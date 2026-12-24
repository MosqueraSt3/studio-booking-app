import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { StatsService } from './stats.service';
import { DAY_KEY_RE } from '../common/utils/studio-time';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@studio/types';

@ApiTags('stats')
@Controller('admin/stats')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.STAFF)
@ApiBearerAuth()
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get()
  getSummary() {
    return this.statsService.getSummary();
  }

  @Get('services')
  getServiceStats(@Query('from') from: string, @Query('to') to: string) {
    return this.statsService.getServiceStats(from, to);
  }

  @Get('sources')
  getSourceStats(@Query('from') from: string, @Query('to') to: string) {
    if (Number.isNaN(Date.parse(from ?? '')) || Number.isNaN(Date.parse(to ?? ''))) {
      throw new BadRequestException('from/to must be dates');
    }
    return this.statsService.getSourceStats(from, to);
  }

  @Get('clients')
  getClientActivity(@Query('from') from: string, @Query('to') to: string) {
    if (!DAY_KEY_RE.test(from ?? '') || !DAY_KEY_RE.test(to ?? '') || from > to) {
      throw new BadRequestException('from/to must be YYYY-MM-DD and from <= to');
    }
    return this.statsService.getClientActivity(from, to);
  }
}
