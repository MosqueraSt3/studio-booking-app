import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AvailabilityService } from './availability.service';
import { BulkCreateAvailabilityDto } from './dto/bulk-create-availability.dto';
import { BlockSlotDto } from './dto/block-slot.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@studio/types';

@ApiTags('availability')
@Controller()
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Get('availability')
  getPublicSlots(
    @Query('staffId') staffId: string,
    @Query('date') date: string,
    @Query('serviceId') serviceId: string,
    @Query('duration') duration?: string,
  ) {
    return this.availabilityService.getAvailableSlots(
      staffId,
      date,
      serviceId,
      duration ? Number(duration) : undefined,
    );
  }

  @Get('admin/availability')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  @ApiBearerAuth()
  getAdminSlots(
    @Query('staffId') staffId: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.availabilityService.getSlotsInRange(staffId, from, to);
  }

  @Post('admin/availability/bulk')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  bulkCreate(@Body() dto: BulkCreateAvailabilityDto) {
    return this.availabilityService.bulkCreate(dto);
  }

  @Delete('admin/availability/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  delete(@Param('id') id: string) {
    return this.availabilityService.delete(id);
  }

  @Patch('admin/availability/:id/block')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  block(@Param('id') id: string, @Body() dto: BlockSlotDto) {
    return this.availabilityService.blockSlot(id, dto);
  }
}
