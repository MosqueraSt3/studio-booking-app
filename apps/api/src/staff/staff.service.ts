import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { SetServicesDto } from './dto/set-services.dto';
import { UserRole } from '@studio/types';

const STAFF_SELECT = {
  id: true,
  isActive: true,
  bio: true,
  instagramUrl: true,
  displayOrder: true,
  isPartner: true,
  commissionPct: true,
  user: {
    select: { id: true, fullName: true, email: true, phone: true },
  },
  staffServices: { select: { serviceId: true } },
};

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.staff.findMany({
      select: STAFF_SELECT,
      orderBy: { displayOrder: 'asc' },
    });
  }

  directory() {
    return this.prisma.staff.findMany({
      select: {
        id: true,
        isActive: true,
        user: { select: { fullName: true } },
        staffServices: { select: { serviceId: true } },
      },
      orderBy: { displayOrder: 'asc' },
    });
  }

  async findOne(id: string) {
    const staff = await this.prisma.staff.findUnique({
      where: { id },
      select: {
        ...STAFF_SELECT,
        staffServices: {
          select: {
            serviceId: true,
            service: { select: { id: true, name: true, categoryId: true } },
          },
        },
      },
    });
    if (!staff) throw new NotFoundException('No se encontró la profesional');
    return staff;
  }

  async create(dto: CreateStaffDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Ese correo ya está en uso');

    const passwordHash = await bcrypt.hash(dto.password, 12);

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: dto.fullName,
          email: dto.email,
          passwordHash,
          phone: dto.phone,
          role: UserRole.STAFF,
        },
      });
      return tx.staff.create({
        data: {
          userId: user.id,
          bio: dto.bio,
          instagramUrl: dto.instagramUrl,
          displayOrder: dto.displayOrder ?? 0,
        },
        select: STAFF_SELECT,
      });
    });
  }

  async update(id: string, dto: UpdateStaffDto) {
    const staff = await this.findOrFail(id);
    const { fullName, phone, ...staffFields } = dto;

    return this.prisma.$transaction(async (tx) => {
      if (fullName !== undefined || phone !== undefined) {
        await tx.user.update({
          where: { id: staff.userId },
          data: { ...(fullName && { fullName }), ...(phone !== undefined && { phone }) },
        });
      }
      return tx.staff.update({
        where: { id },
        data: staffFields,
        select: STAFF_SELECT,
      });
    });
  }

  /**
   * "Deleting" a professional deactivates them: their bookings, client notes and income are studio history.
   * They lose access at once and their open agenda slots are removed.
   */
  async remove(id: string) {
    const staff = await this.findOrFail(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.availabilitySlot.deleteMany({ where: { staffId: id } });
      await tx.staff.update({ where: { id }, data: { isActive: false } });
      await tx.refreshToken.updateMany({
        where: { userId: staff.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  }

  async setServices(id: string, dto: SetServicesDto) {
    await this.findOrFail(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.staffService.deleteMany({ where: { staffId: id } });
      if (dto.serviceIds.length > 0) {
        await tx.staffService.createMany({
          data: dto.serviceIds.map((serviceId) => ({ staffId: id, serviceId })),
        });
      }
    });
    return this.findOne(id);
  }

  private async findOrFail(id: string) {
    const staff = await this.prisma.staff.findUnique({ where: { id } });
    if (!staff) throw new NotFoundException('No se encontró la profesional');
    return staff;
  }
}
