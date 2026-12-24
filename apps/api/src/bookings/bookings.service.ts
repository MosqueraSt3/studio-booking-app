import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, UserRole } from '@studio/types';
import { DAY_KEY_RE, dayEnd, dayKey, dayStart } from '../common/utils/studio-time';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';

const VALID_TRANSITIONS: Partial<Record<BookingStatus, BookingStatus[]>> = {
  [BookingStatus.PENDING]: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
  [BookingStatus.CONFIRMED]: [
    BookingStatus.COMPLETED,
    BookingStatus.CANCELLED,
    BookingStatus.NO_SHOW,
  ],
  [BookingStatus.COMPLETED]: [BookingStatus.CANCELLED],
  [BookingStatus.CANCELLED]: [BookingStatus.PENDING],
};

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(from: string, to: string, staffId?: string) {
    return this.prisma.booking.findMany({
      where: {
        startsAt: { gte: new Date(from), lte: new Date(to) },
        ...(staffId ? { staffId } : {}),
      },
      include: {
        client: { select: { id: true, fullName: true, phone: true, email: true } },
        service: { select: { id: true, name: true, durationMinutes: true } },
        staff: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { startsAt: 'asc' },
    });
  }

  async todayConfirmed(date?: string) {
    const day = date ?? dayKey(new Date());
    if (!DAY_KEY_RE.test(day)) throw new BadRequestException('date must be YYYY-MM-DD');

    return this.prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        startsAt: { gte: dayStart(day), lte: dayEnd(day) },
      },
      include: {
        client: { select: { id: true, fullName: true, phone: true } },
        service: { select: { id: true, name: true, durationMinutes: true } },
      },
      orderBy: { startsAt: 'asc' },
    });
  }

  async findOne(id: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        client: true,
        service: { include: { category: true } },
        staff: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });
    if (!booking) throw new NotFoundException('No se encontró la cita');
    return booking;
  }

  async create(dto: CreateBookingDto) {
    const service = await this.prisma.service.findUnique({ where: { id: dto.serviceId } });
    if (!service) throw new NotFoundException('No se encontró el servicio');

    if (dto.isRetouch && service.retouchPrice === null) {
      throw new BadRequestException('Este servicio no tiene precio de retoque');
    }

    const client = await this.prisma.user.findUnique({
      where: { id: dto.clientId },
      select: { role: true, anonymizedAt: true },
    });
    if (!client || client.role !== UserRole.CLIENT || client.anonymizedAt) throw new NotFoundException('No se encontró la clienta');

    const defaultPrice = dto.isRetouch ? service.retouchPrice! : service.price;

    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60000);

    return this.prisma.$transaction(async (tx) => {
      const conflict = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM bookings
        WHERE staff_id = ${dto.staffId}::uuid
          AND status NOT IN ('CANCELLED', 'NO_SHOW')
          AND starts_at < ${endsAt}
          AND ends_at > ${startsAt}
        FOR UPDATE
      `;

      if (conflict.length > 0) {
        throw new ConflictException('Ese horario ya está ocupado');
      }

      return tx.booking.create({
        data: {
          clientId: dto.clientId,
          staffId: dto.staffId,
          serviceId: dto.serviceId,
          isRetouch: dto.isRetouch ?? false,
          startsAt,
          endsAt,
          notes: dto.notes,
          source: dto.source,
          sourceCode: dto.sourceCode?.trim() || null,
          priceCharged: dto.priceCharged ?? defaultPrice,
          depositAmount: dto.depositAmount ?? 0,
          fineAmount: dto.fineAmount ?? 0,
          status: BookingStatus.CONFIRMED,
        },
        include: {
          client: { select: { id: true, fullName: true, phone: true } },
          service: true,
        },
      });
    });
  }

  async update(id: string, dto: UpdateBookingDto) {
    const booking = await this.findOne(id);
    const staffId = dto.staffId ?? booking.staffId;
    const serviceId = dto.serviceId ?? booking.serviceId;
    const serviceChanged = serviceId !== booking.serviceId;

    let startsAt = booking.startsAt;
    let endsAt = booking.endsAt;

    if (dto.startsAt || serviceChanged) {
      const service = await this.prisma.service.findUnique({ where: { id: serviceId } });
      if (!service) throw new NotFoundException('No se encontró el servicio');
      if (dto.startsAt) startsAt = new Date(dto.startsAt);
      endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60000);
    }

    if (dto.startsAt || dto.staffId || serviceChanged) {
      return this.prisma.$transaction(async (tx) => {
        const conflict = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM bookings
          WHERE staff_id = ${staffId}::uuid
            AND id != ${id}::uuid
            AND status NOT IN ('CANCELLED', 'NO_SHOW')
            AND starts_at < ${endsAt}
            AND ends_at > ${startsAt}
          FOR UPDATE
        `;
        if (conflict.length > 0) throw new ConflictException('Ese horario ya está ocupado');

        return tx.booking.update({
          where: { id },
          data: {
            staffId,
            serviceId,
            startsAt,
            endsAt,
            ...(dto.notes !== undefined && { notes: dto.notes || null }),
            ...(dto.source !== undefined && { source: dto.source }),
            ...(dto.sourceCode !== undefined && { sourceCode: dto.sourceCode?.trim() || null }),
            ...(dto.priceCharged !== undefined && { priceCharged: dto.priceCharged }),
            ...(dto.depositAmount !== undefined && { depositAmount: dto.depositAmount }),
            ...(dto.fineAmount !== undefined && { fineAmount: dto.fineAmount }),
          },
          include: {
            client: { select: { id: true, fullName: true, phone: true } },
            service: { select: { id: true, name: true, durationMinutes: true } },
          },
        });
      });
    }

    return this.prisma.booking.update({
      where: { id },
      data: {
        ...(dto.notes !== undefined && { notes: dto.notes || null }),
        ...(dto.source !== undefined && { source: dto.source }),
        ...(dto.sourceCode !== undefined && { sourceCode: dto.sourceCode?.trim() || null }),
        ...(dto.priceCharged !== undefined && { priceCharged: dto.priceCharged }),
        ...(dto.depositAmount !== undefined && { depositAmount: dto.depositAmount }),
        ...(dto.fineAmount !== undefined && { fineAmount: dto.fineAmount }),
      },
      include: {
        client: { select: { id: true, fullName: true, phone: true } },
        service: { select: { id: true, name: true, durationMinutes: true } },
      },
    });
  }

  /**
   * Deletes a booking logged by mistake. Cancelling is for appointments that did not happen;
   * deleting removes the record everywhere (reports, finances preview and Lumen's next snapshot).
   * A booking the client already rated is kept: its survey answer is real feedback.
   */
  async remove(id: string) {
    await this.findOne(id);
    const review = await this.prisma.review.findUnique({ where: { bookingId: id } });
    if (review) {
      throw new BadRequestException(
        'Esta cita tiene respuesta de encuesta y no se puede eliminar; cancélala si no ocurrió.',
      );
    }
    await this.prisma.$transaction([
      this.prisma.bookingReminder.deleteMany({ where: { bookingId: id } }),
      this.prisma.booking.delete({ where: { id } }),
    ]);
    return { id };
  }

  async updateStatus(id: string, dto: UpdateBookingStatusDto) {
    const booking = await this.findOne(id);
    const current = booking.status as BookingStatus;
    const next = dto.status as BookingStatus;

    const allowed = VALID_TRANSITIONS[current] ?? [];
    if (!allowed.includes(next)) {
      throw new BadRequestException(
        `Cannot transition from ${current} to ${next}`,
      );
    }

    if (next === BookingStatus.CANCELLED && !dto.cancellationReason) {
      throw new BadRequestException('Escribe el motivo de la cancelación');
    }

    return this.prisma.booking.update({
      where: { id },
      data: {
        status: next,
        cancellationReason: dto.cancellationReason ?? null,
      },
    });
  }
}
