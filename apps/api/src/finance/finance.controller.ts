import {
  Controller,
  Delete,
  Post,
  Get,
  Patch,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { FinanceService } from './finance.service';
import { BalanceService } from './balance.service';
import { AddMovementDto, SaveBalanceDto, SetOpeningDto } from './dto/balance.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserRole, type User } from '@studio/types';
import { AuditAction } from '@studio/db';
import { Audit } from '../audit/audit.decorator';
import {
  ReplaceExpensesDto,
  ReportMonthQueryDto,
  ReportPeriodQueryDto,
  UpdateNotesDto,
  UpdateReportConfigDto,
  UpsertEntriesDto,
} from './dto/finance-report.dto';

@ApiTags('finance')
@Controller('admin/finance')
@UseGuards(JwtAuthGuard, RolesGuard)
// Studio finances (every professional's income, expenses, commissions): owner only.
// A professional sees only her own income through GET my-income (issue #33).
@Roles(UserRole.ADMIN)
@ApiBearerAuth()
export class FinanceController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly balanceService: BalanceService,
  ) {}

  // ── Own income (STAFF) ─────────────────────────────────────────────────────

  @Get('my-income')
  @Roles(UserRole.ADMIN, UserRole.STAFF)
  myIncome(@CurrentUser() user: User, @Query('year', ParseIntPipe) year: number) {
    return this.financeService.myIncome(user.id, year);
  }

  // ── Reports ────────────────────────────────────────────────────────────────

  @Get('reports')
  listReports(@Query() { year, month }: ReportMonthQueryDto) {
    return this.financeService.listReports(year, month);
  }

  @Get('reports/ensure')
  ensureReport(@Query() { year, month, period }: ReportPeriodQueryDto) {
    return this.financeService.ensureReport(year, month, period);
  }

  @Patch('reports/:id/notes')
  updateNotes(@Param('id') id: string, @Body() body: UpdateNotesDto) {
    return this.financeService.updateNotes(id, body.notes);
  }

  @Get('annual')
  annualOverview(@Query('year', ParseIntPipe) year: number) {
    return this.financeService.annualOverview(year);
  }

  // ── Bookings preview ──────────────────────────────────────────────────────

  @Get('bookings-preview')
  bookingsPreview(@Query() { year, month, period }: ReportPeriodQueryDto) {
    return this.financeService.bookingsPreview(year, month, period);
  }

  // ── Entries ────────────────────────────────────────────────────────────────

  @Audit(AuditAction.UPDATE, 'finance_report')
  @Put('reports/:id/entries')
  upsertEntries(@Param('id') id: string, @Body() body: UpsertEntriesDto) {
    return this.financeService.upsertEntries(id, body.entries);
  }

  // ── Expenses ───────────────────────────────────────────────────────────────

  @Audit(AuditAction.UPDATE, 'finance_report')
  @Put('reports/:id/expenses')
  replaceExpenses(@Param('id') id: string, @Body() body: ReplaceExpensesDto) {
    return this.financeService.replaceExpenses(id, body.expenses);
  }

  // ── Config ─────────────────────────────────────────────────────────────────

  @Audit(AuditAction.UPDATE, 'finance_report')
  @Patch('reports/:id/config')
  updateConfig(@Param('id') id: string, @Body() body: UpdateReportConfigDto) {
    return this.financeService.updateConfig(id, body);
  }

  // ── Balance sheet ──────────────────────────────────────────────────────────

  @Get('balance')
  balance(@Query() { year, month }: ReportMonthQueryDto) {
    return this.balanceService.get(year, month);
  }

  @Audit(AuditAction.UPDATE, 'balance_sheet')
  @Put('balance')
  saveBalance(@Body() { year, month, items, notes }: SaveBalanceDto) {
    return this.balanceService.save(year, month, items, notes);
  }

  // ── Pockets ────────────────────────────────────────────────────────────────

  @Audit(AuditAction.UPDATE, 'pocket_movement')
  @Put('pockets/opening')
  setOpening(@Body() { date, balances }: SetOpeningDto) {
    return this.balanceService.setOpening(date, balances);
  }

  @Audit(AuditAction.CREATE, 'pocket_movement')
  @Post('pockets/movements')
  addMovement(@Body() body: AddMovementDto) {
    return this.balanceService.addMovement(body);
  }

  @Audit(AuditAction.DELETE, 'pocket_movement')
  @Delete('pockets/movements/:id')
  removeMovement(@Param('id', ParseUUIDPipe) id: string) {
    return this.balanceService.removeMovement(id);
  }
}
