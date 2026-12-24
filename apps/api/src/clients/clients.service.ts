import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { CreateClientNoteDto } from './dto/create-client-note.dto';
import { ClientListQueryDto } from './dto/client-list-query.dto';
import { UpdateConsentDto } from './dto/update-consent.dto';
import { BookingStatus, User, UserRole } from '@studio/types';
import { clientDataReport } from './client-data-report';
import { promotionsGrant } from './promotions-consent';

// "YYYY-MM-DD" → Date for the @db.Date column; null clears it, undefined leaves it untouched
const toDate = (value: string | null | undefined) =>
  value ? new Date(`${value.slice(0, 10)}T00:00:00.000Z`) : value;

export const RETENTION_YEARS = 3;

/**
 * Clients whose data is no longer needed: registered, and last booked, over 3 years ago. An upcoming booking keeps her.
 * 29 February falls on 1 March, so nobody is listed early.
 */
export const inactiveFilter = (now = new Date()) => {
  const limit = new Date(now);
  limit.setUTCFullYear(limit.getUTCFullYear() - RETENTION_YEARS);
  return { createdAt: { lt: limit }, bookings: { none: { startsAt: { gte: limit } } } };
};

type Viewer = Pick<User, 'id' | 'role'>;

/** Private notes are for their author and ADMIN. No viewer means an internal call whose result is not sent out. */
const visibleNotes = (viewer?: Viewer) =>
  !viewer || viewer.role === UserRole.ADMIN
    ? {}
    : { OR: [{ isPrivate: false }, { staff: { userId: viewer.id } }] };

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ClientListQueryDto) {
    const { search, inactive, page, limit } = query;
    const skip = (page - 1) * limit;

    const where = {
      role: UserRole.CLIENT,
      anonymizedAt: null,
      ...(inactive && inactiveFilter()),
      ...(search && {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' as const } },
          { phone: { contains: search } },
          { email: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { fullName: 'asc' },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          birthDate: true,
          favoriteColor: true,
          createdAt: true,
          _count: { select: { bookings: true } },
          bookings: {
            orderBy: { startsAt: 'desc' },
            take: 1,
            select: { startsAt: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, viewer?: Viewer) {
    const client = await this.prisma.user.findUnique({
      where: { id },
      include: {
        bookings: {
          include: { service: true },
          orderBy: { startsAt: 'desc' },
        },
        clientNotes: {
          where: visibleNotes(viewer),
          include: { staff: { include: { user: { select: { fullName: true } } } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!client || client.role !== UserRole.CLIENT || client.anonymizedAt) {
      throw new NotFoundException('No se encontró la clienta');
    }
    return client;
  }

  async create(dto: CreateClientDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Ese correo ya está registrado');

    // Clients do not sign in (no client portal yet): without a password, a random one nobody knows
    const passwordHash = await bcrypt.hash(dto.password ?? randomBytes(32).toString('base64url'), 12);
    return this.prisma.user.create({
      data: {
        email: dto.email,
        fullName: dto.fullName,
        phone: dto.phone,
        birthDate: toDate(dto.birthDate),
        favoriteColor: dto.favoriteColor,
        passwordHash,
        role: UserRole.CLIENT,
      },
    });
  }

  async update(id: string, dto: UpdateClientDto) {
    await this.findOne(id);
    return this.prisma.user.update({
      where: { id },
      data: { ...dto, birthDate: toDate(dto.birthDate) },
    });
  }

  /**
   * Grants or revokes the promotions authorisation and records the signed consent version.
   * Granting needs its source (paper form v02, WhatsApp reply, survey) as proof; revoking keeps the date.
   */
  async updateConsent(id: string, dto: UpdateConsentDto, viewer: Viewer) {
    const client = await this.findOne(id, viewer);
    const data: Record<string, unknown> = {};

    if (dto.promotions === true && !client.promotionsConsent) {
      if (!dto.source) throw new BadRequestException('Indica cómo dio la autorización');
      Object.assign(data, promotionsGrant(dto.source));
    } else if (dto.promotions === false && client.promotionsConsent) {
      Object.assign(data, { promotionsConsent: false, promotionsRevokedAt: new Date() });
    }
    if (dto.consentFormVersion !== undefined) data.consentFormVersion = dto.consentFormVersion;
    if (dto.consentFormSignedAt !== undefined) data.consentFormSignedAt = toDate(dto.consentFormSignedAt);

    if (Object.keys(data).length === 0) return client;
    await this.prisma.user.update({ where: { id }, data });
    return this.findOne(id, viewer);
  }

  /**
   * Erases a client's personal data (Ley 1581, art. 15). Without bookings the whole record goes; with bookings they
   * stay without identity, so the studio's income and statistics do not change. It cannot be undone.
   */
  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.$transaction(async (tx) => {
      const upcoming = await tx.booking.count({
        where: {
          clientId: id,
          status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
          startsAt: { gt: new Date() },
        },
      });
      if (upcoming > 0) throw new ConflictException('Tiene una cita próxima. Cancélala antes de eliminar sus datos.');

      await tx.clientNote.deleteMany({ where: { clientId: id } });
      await tx.notificationPreference.deleteMany({ where: { userId: id } });
      await tx.refreshToken.deleteMany({ where: { userId: id } });

      if ((await tx.booking.count({ where: { clientId: id } })) === 0) {
        await tx.user.delete({ where: { id } });
        return;
      }

      // Free text can name her
      await tx.booking.updateMany({
        where: { clientId: id },
        data: { notes: null, cancellationReason: null, surveyToken: null },
      });
      await tx.review.updateMany({ where: { clientId: id }, data: { comment: null } });
      await tx.user.update({
        where: { id },
        data: {
          fullName: 'Clienta anonimizada',
          email: `${id}@anonimizada.invalid`, // the column is required and unique
          passwordHash: '!',
          phone: null,
          birthDate: null,
          favoriteColor: null,
          avatarUrl: null,
          promotionsConsent: false,
          anonymizedAt: new Date(),
        },
      });
    });
  }

  async dataReport(id: string, viewer: Viewer) {
    const client = await this.findOne(id, viewer);
    const [reviews, contacts] = await Promise.all([
      this.prisma.review.findMany({ where: { clientId: id }, orderBy: { createdAt: 'desc' } }),
      this.prisma.clientContact.findMany({ where: { clientId: id }, orderBy: { sentAt: 'desc' } }),
    ]);
    return clientDataReport({ ...client, reviews, contacts });
  }

  async addNote(clientId: string, staffUserId: string, dto: CreateClientNoteDto) {
    await this.findOne(clientId);
    const staff = await this.prisma.staff.findUnique({ where: { userId: staffUserId } });
    if (!staff) throw new NotFoundException('Tu cuenta no tiene perfil de profesional, así que no puede escribir notas');

    return this.prisma.clientNote.create({
      data: { clientId, staffId: staff.id, content: dto.content },
    });
  }

  async getNotes(clientId: string, viewer: Viewer) {
    return this.prisma.clientNote.findMany({
      where: { clientId, ...visibleNotes(viewer) },
      include: {
        staff: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
