import {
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
import { UserRole } from '@studio/types';

// "YYYY-MM-DD" → Date for the @db.Date column; null clears it, undefined leaves it untouched
const toDate = (value: string | null | undefined) =>
  value ? new Date(`${value.slice(0, 10)}T00:00:00.000Z`) : value;

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ClientListQueryDto) {
    const { search, page, limit } = query;
    const skip = (page - 1) * limit;

    const where = search
      ? {
          role: UserRole.CLIENT,
          OR: [
            { fullName: { contains: search, mode: 'insensitive' as const } },
            { phone: { contains: search } },
            { email: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : { role: UserRole.CLIENT };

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

  async findOne(id: string) {
    const client = await this.prisma.user.findUnique({
      where: { id },
      include: {
        bookings: {
          include: { service: true },
          orderBy: { startsAt: 'desc' },
        },
        clientNotes: {
          include: { staff: { include: { user: { select: { fullName: true } } } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!client || client.role !== UserRole.CLIENT) {
      throw new NotFoundException(`Client ${id} not found`);
    }
    return client;
  }

  async create(dto: CreateClientDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email already registered');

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

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.clientNote.deleteMany({ where: { clientId: id } });
    await this.prisma.booking.deleteMany({ where: { clientId: id } });
    return this.prisma.user.delete({ where: { id } });
  }

  async addNote(clientId: string, staffUserId: string, dto: CreateClientNoteDto) {
    const staff = await this.prisma.staff.findUnique({ where: { userId: staffUserId } });
    if (!staff) throw new NotFoundException('Staff profile not found');

    return this.prisma.clientNote.create({
      data: { clientId, staffId: staff.id, content: dto.content },
    });
  }

  async getNotes(clientId: string) {
    return this.prisma.clientNote.findMany({
      where: { clientId },
      include: {
        staff: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
