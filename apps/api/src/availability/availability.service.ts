import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BulkCreateAvailabilityDto } from './dto/bulk-create-availability.dto';
import { BlockSlotDto } from './dto/block-slot.dto';

@Injectable()
export class AvailabilityService {
  constructor(private readonly prisma: PrismaService) {}

  async getAvailableSlots(staffId: string, date: string, serviceId: string, durationOverride?: number) {
    const slotDate = new Date(date + 'T12:00:00');

    const service = await this.prisma.service.findUnique({ where: { id: serviceId } });
    if (!service) throw new NotFoundException('Service not found');

    const effectiveDuration = durationOverride ?? service.durationMinutes;

    const windows = await this.prisma.availabilitySlot.findMany({
      where: { staffId, slotDate, isBlocked: false },
      orderBy: { startTime: 'asc' },
    });

    const dayStart = new Date(slotDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(slotDate);
    dayEnd.setHours(23, 59, 59, 999);

    const bookings = await this.prisma.booking.findMany({
      where: {
        staffId,
        status: { notIn: ['CANCELLED', 'NO_SHOW'] },
        startsAt: { gte: dayStart, lte: dayEnd },
      },
    });

    const bookedRanges = bookings.map((b) => ({
      start: b.startsAt.getHours() * 60 + b.startsAt.getMinutes(),
      end: b.endsAt.getHours() * 60 + b.endsAt.getMinutes(),
    }));

    const STEP = 30; // minutes between slot options
    const result: Array<typeof windows[0] & { id: string; startTime: string; endTime: string }> = [];

    for (const window of windows) {
      const [wsh, wsm] = window.startTime.split(':').map(Number);
      const [weh, wem] = window.endTime.split(':').map(Number);
      const windowStart = wsh * 60 + wsm;
      const windowEnd = weh * 60 + wem;

      for (let t = windowStart; t + effectiveDuration <= windowEnd; t += STEP) {
        const tEnd = t + effectiveDuration;
        const hasConflict = bookedRanges.some((b) => b.start < tEnd && b.end > t);
        if (hasConflict) continue;

        const hh = String(Math.floor(t / 60)).padStart(2, '0');
        const mm = String(t % 60).padStart(2, '0');
        const ehh = String(Math.floor(tEnd / 60)).padStart(2, '0');
        const emm = String(tEnd % 60).padStart(2, '0');

        result.push({
          ...window,
          id: `${window.id}_${hh}${mm}`,
          startTime: `${hh}:${mm}`,
          endTime: `${ehh}:${emm}`,
        });
      }
    }

    return result;
  }

  async getSlotsInRange(staffId: string, from: string, to: string) {
    return this.prisma.availabilitySlot.findMany({
      where: {
        staffId,
        slotDate: { gte: new Date(from), lte: new Date(to) },
      },
      orderBy: [{ slotDate: 'asc' }, { startTime: 'asc' }],
    });
  }

  async bulkCreate(dto: BulkCreateAvailabilityDto) {
    const from = new Date(dto.fromDate);
    const to = new Date(dto.toDate);
    const created: unknown[] = [];

    const current = new Date(from);
    while (current <= to) {
      if (dto.daysOfWeek.includes(current.getUTCDay())) {
        const existing = await this.prisma.availabilitySlot.findFirst({
          where: {
            staffId: dto.staffId,
            slotDate: new Date(current),
            startTime: dto.startTime,
          },
        });
        if (!existing) {
          const slot = await this.prisma.availabilitySlot.create({
            data: {
              staffId: dto.staffId,
              slotDate: new Date(current),
              startTime: dto.startTime,
              endTime: dto.endTime,
            },
          });
          created.push(slot);
        }
      }
      current.setDate(current.getDate() + 1);
    }

    return { created: created.length };
  }

  async delete(id: string) {
    await this.findOrFail(id);
    return this.prisma.availabilitySlot.delete({ where: { id } });
  }

  async blockSlot(id: string, dto: BlockSlotDto) {
    await this.findOrFail(id);
    return this.prisma.availabilitySlot.update({
      where: { id },
      data: { isBlocked: dto.isBlocked, blockReason: dto.blockReason ?? null },
    });
  }

  private async findOrFail(id: string) {
    const slot = await this.prisma.availabilitySlot.findUnique({ where: { id } });
    if (!slot) throw new NotFoundException(`Availability slot ${id} not found`);
    return slot;
  }
}
