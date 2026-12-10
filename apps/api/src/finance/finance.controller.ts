import {
  Controller,
  Get,
  Patch,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { FinanceService } from './finance.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '@studio/types';

@ApiTags('finance')
@Controller('admin/finance')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.STAFF)
@ApiBearerAuth()
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  // ── Reports ────────────────────────────────────────────────────────────────

  @Get('reports')
  listReports(
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
  ) {
    return this.financeService.listReports(year, month);
  }

  @Get('reports/ensure')
  ensureReport(
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @Query('period', ParseIntPipe) period: number,
  ) {
    return this.financeService.ensureReport(year, month, period);
  }

  @Patch('reports/:id/notes')
  updateNotes(@Param('id') id: string, @Body() body: { notes: string }) {
    return this.financeService.updateNotes(id, body.notes);
  }

  @Get('annual')
  annualOverview(@Query('year', ParseIntPipe) year: number) {
    return this.financeService.annualOverview(year);
  }

  // ── Bookings preview ──────────────────────────────────────────────────────

  @Get('bookings-preview')
  bookingsPreview(
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @Query('period', ParseIntPipe) period: number,
  ) {
    return this.financeService.bookingsPreview(year, month, period);
  }

  // ── Entries ────────────────────────────────────────────────────────────────

  @Put('reports/:id/entries')
  upsertEntries(
    @Param('id') id: string,
    @Body() body: { entries: Array<{ staffId: string; date: string; amount: number }> },
  ) {
    return this.financeService.upsertEntries(id, body.entries);
  }

  // ── Expenses ───────────────────────────────────────────────────────────────

  @Put('reports/:id/expenses')
  replaceExpenses(
    @Param('id') id: string,
    @Body() body: { expenses: Array<{ name: string; amount: number }> },
  ) {
    return this.financeService.replaceExpenses(id, body.expenses);
  }

  // ── Config ─────────────────────────────────────────────────────────────────

  @Patch('reports/:id/config')
  updateConfig(
    @Param('id') id: string,
    @Body()
    body: {
      savingsPct?: number;
      reinvestmentPct?: number;
      suppliesPct?: number;
      suppliesBalance?: number;
      suppliesDeductions?: number;
      ownerDeductions?: number;
      ownerCarryForward?: number;
    },
  ) {
    return this.financeService.updateConfig(id, body);
  }
}
