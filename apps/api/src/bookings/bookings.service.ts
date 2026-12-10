import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@studio/types';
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
    const base = date ? new Date(date + 'T12:00:00') : new Date();
    const start = new Date(base);
    start.setHours(0, 0, 0, 0);
    const end = new Date(base);
    end.setHours(23, 59, 59, 999);

    return this.prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        startsAt: { gte: start, lte: end },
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
        staff: { include: { user: true } },
      },
    });
    if (!booking) throw new NotFoundException(`Booking ${id} not found`);
    return booking;
  }

  async create(dto: CreateBookingDto) {
    const service = await this.prisma.service.findUnique({ where: { id: dto.serviceId } });
    if (!service) throw new NotFoundException('Service not found');

    if (dto.isRetouch && service.retouchPrice === null) {
      throw new BadRequestException('This service does not have a retouch price');
    }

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
        throw new ConflictException('This time slot is already booked');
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

    let startsAt = booking.startsAt;
    let endsAt = booking.endsAt;

    if (dto.startsAt) {
      const service = await this.prisma.service.findUnique({ where: { id: booking.serviceId } });
      if (!service) throw new NotFoundException('Service not found');
      startsAt = new Date(dto.startsAt);
      endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60000);
    }

    if (dto.startsAt || dto.staffId) {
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
        if (conflict.length > 0) throw new ConflictException('This time slot is already booked');

        return tx.booking.update({
          where: { id },
          data: {
            staffId,
            startsAt,
            endsAt,
            ...(dto.notes !== undefined && { notes: dto.notes || null }),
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
      throw new BadRequestException('cancellationReason is required when cancelling');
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
