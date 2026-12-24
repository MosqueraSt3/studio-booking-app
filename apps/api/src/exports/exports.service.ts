import { Injectable } from '@nestjs/common';
import { BookingStatus, UserRole } from '@studio/types';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceService } from '../finance/finance.service';
import { toCsv, type CsvValue } from '../common/utils/csv';
import {
  dayKey,
  daysBetween,
  followUpBucket,
  isoWeekday,
  shiftDay,
  timeKey,
  visitCycleDays,
} from '../common/utils/studio-time';

export const EXPORT_DATASETS = [
  'bookings',
  'clients',
  'finance-quincenas',
  'finance-monthly',
  'finance-daily-income',
  'finance-expenses',
] as const;

export type ExportDataset = (typeof EXPORT_DATASETS)[number];

// Colombia has no DST, so the studio day always starts at 05:00 UTC
const dayStart = (key: string) => new Date(`${key}T00:00:00-05:00`);

const round1 = (n: number) => Math.round(n * 10) / 10;
const pctOf = (n: number, d: number) => (d > 0 ? round1((n / d) * 100) : null);

const periodBounds = (year: number, month: number, period: number) => {
  const mm = String(month).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return period === 1
    ? { start: `${year}-${mm}-01`, end: `${year}-${mm}-15` }
    : { start: `${year}-${mm}-16`, end: `${year}-${mm}-${lastDay}` };
};

@Injectable()
export class ExportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly finance: FinanceService,
  ) {}

  build(dataset: ExportDataset, from: string, to: string): Promise<string> {
    switch (dataset) {
      case 'bookings':
        return this.bookings(from, to);
      case 'clients':
        return this.clients(from, to);
      case 'finance-quincenas':
        return this.financeQuincenas(from, to);
      case 'finance-monthly':
        return this.financeMonthly(from, to);
      case 'finance-daily-income':
        return this.financeDailyIncome(from, to);
      case 'finance-expenses':
        return this.financeExpenses(from, to);
    }
  }

  // ── Bookings: one row per booking ──────────────────────────────────────────

  private async bookings(from: string, to: string) {
    const [bookings, firstVisits] = await Promise.all([
      this.prisma.booking.findMany({
        where: { startsAt: { gte: dayStart(from), lt: dayStart(shiftDay(to, 1)) } },
        include: {
          service: { include: { category: true } },
          staff: { include: { user: { select: { fullName: true } } } },
          client: { select: { fullName: true } },
        },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.booking.groupBy({
        by: ['clientId'],
        where: { status: BookingStatus.COMPLETED },
        _min: { startsAt: true },
      }),
    ]);
    const firstVisitDay = new Map(firstVisits.map((f) => [f.clientId, f._min.startsAt ? dayKey(f._min.startsAt) : null]));

    const columns = [
      'booking_id', 'date', 'start_time', 'end_time', 'weekday', 'duration_min', 'status', 'is_retouch',
      'service_id', 'service_name', 'category_name', 'staff_id', 'staff_name', 'client_id', 'client_name',
      'price_charged', 'deposit_amount', 'fine_amount', 'revenue', 'is_client_first_visit',
      'cancellation_reason', 'created_at', 'lead_time_days', 'source', 'source_code',
    ] as const;

    const rows = bookings.map((b) => {
      const date = dayKey(b.startsAt);
      const completed = b.status === BookingStatus.COMPLETED;
      return {
        booking_id: b.id,
        date,
        start_time: timeKey(b.startsAt),
        end_time: timeKey(b.endsAt),
        weekday: isoWeekday(date),
        duration_min: Math.round((b.endsAt.getTime() - b.startsAt.getTime()) / 60_000),
        status: b.status,
        is_retouch: b.isRetouch,
        service_id: b.serviceId,
        service_name: b.service.name,
        category_name: b.service.category.name,
        staff_id: b.staffId,
        staff_name: b.staff.user.fullName,
        client_id: b.clientId,
        client_name: b.client.fullName,
        price_charged: Number(b.priceCharged),
        deposit_amount: Number(b.depositAmount),
        fine_amount: Number(b.fineAmount),
        // Same definition as finance's "load from bookings": price + fine of completed bookings
        revenue: completed ? Number(b.priceCharged) + Number(b.fineAmount) : 0,
        is_client_first_visit: completed && firstVisitDay.get(b.clientId) === date,
        cancellation_reason: b.cancellationReason,
        created_at: b.createdAt.toISOString(),
        lead_time_days: daysBetween(dayKey(b.createdAt), date),
        source: b.source,
        source_code: b.sourceCode,
      } satisfies Record<(typeof columns)[number], CsvValue>;
    });

    return toCsv(columns, rows);
  }

  // ── Clients: one row per client, lifetime metrics + metrics inside the range ─

  private async clients(from: string, to: string) {
    const [clients, bookings, upcoming] = await Promise.all([
      this.prisma.user.findMany({
        where: { role: UserRole.CLIENT },
        select: {
          id: true,
          fullName: true,
          createdAt: true,
          promotionsConsent: true,
          promotionsConsentAt: true,
          promotionsConsentSource: true,
          promotionsRevokedAt: true,
          consentFormVersion: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.booking.findMany({
        where: { status: { in: [BookingStatus.COMPLETED, BookingStatus.CANCELLED, BookingStatus.NO_SHOW] } },
        select: {
          clientId: true,
          startsAt: true,
          status: true,
          priceCharged: true,
          fineAmount: true,
          service: { select: { name: true, retouchIntervalDays: true } },
        },
        orderBy: { startsAt: 'asc' },
      }),
      this.prisma.booking.findMany({
        where: { status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] }, startsAt: { gt: new Date() } },
        select: { clientId: true },
        distinct: ['clientId'],
      }),
    ]);
    const hasUpcoming = new Set(upcoming.map((b) => b.clientId));

    type Acc = {
      visits: Array<{ day: string; revenue: number; retouchIntervals: Array<number | null> }>;
      services: Map<string, number>;
      cancelled: number;
      noShow: number;
    };
    const byClient = new Map<string, Acc>();
    for (const b of bookings) {
      const acc: Acc = byClient.get(b.clientId) ?? { visits: [], services: new Map(), cancelled: 0, noShow: 0 };
      byClient.set(b.clientId, acc);
      if (b.status === BookingStatus.CANCELLED) acc.cancelled++;
      else if (b.status === BookingStatus.NO_SHOW) acc.noShow++;
      else {
        // One visit per client per studio day, as in the activity dashboard
        const day = dayKey(b.startsAt);
        const revenue = Number(b.priceCharged) + Number(b.fineAmount);
        const last = acc.visits[acc.visits.length - 1];
        if (last?.day === day) {
          last.revenue += revenue;
          last.retouchIntervals.push(b.service.retouchIntervalDays);
        } else acc.visits.push({ day, revenue, retouchIntervals: [b.service.retouchIntervalDays] });
        acc.services.set(b.service.name, (acc.services.get(b.service.name) ?? 0) + 1);
      }
    }

    const today = dayKey(new Date());
    const columns = [
      'client_id', 'client_name', 'registered_at', 'first_visit', 'last_visit', 'lifetime_visits',
      'lifetime_revenue', 'avg_ticket', 'avg_days_between_visits', 'days_since_last_visit', 'retouch_cycle_days',
      'follow_up_bucket',
      'has_upcoming_booking', 'cancelled_bookings', 'no_show_bookings', 'most_frequent_service',
      'is_new_in_range', 'visits_in_range', 'revenue_in_range',
      'promotions_consent', 'promotions_consent_at', 'promotions_consent_source', 'promotions_revoked_at',
      'consent_form_version',
    ] as const;

    const rows = clients.map((c) => {
      const acc = byClient.get(c.id);
      const visits = acc?.visits ?? [];
      const first = visits[0]?.day ?? null;
      const last = visits[visits.length - 1]?.day ?? null;
      const lifetimeRevenue = visits.reduce((s, v) => s + v.revenue, 0);
      const inRange = visits.filter((v) => v.day >= from && v.day <= to);
      const daysSince = last ? daysBetween(last, today) : null;
      const cycleDays = visits.length ? visitCycleDays(visits[visits.length - 1].retouchIntervals) : null;
      const topService = acc ? [...acc.services.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] : undefined;
      return {
        client_id: c.id,
        client_name: c.fullName,
        registered_at: dayKey(c.createdAt),
        first_visit: first,
        last_visit: last,
        lifetime_visits: visits.length,
        lifetime_revenue: lifetimeRevenue,
        avg_ticket: visits.length ? Math.round(lifetimeRevenue / visits.length) : null,
        avg_days_between_visits:
          visits.length > 1 && first && last ? round1(daysBetween(first, last) / (visits.length - 1)) : null,
        days_since_last_visit: daysSince,
        retouch_cycle_days: cycleDays,
        follow_up_bucket:
          daysSince !== null && cycleDays !== null && !hasUpcoming.has(c.id) ? followUpBucket(daysSince, cycleDays) : null,
        has_upcoming_booking: hasUpcoming.has(c.id),
        cancelled_bookings: acc?.cancelled ?? 0,
        no_show_bookings: acc?.noShow ?? 0,
        most_frequent_service: topService ?? null,
        is_new_in_range: first !== null && first >= from && first <= to,
        visits_in_range: inRange.length,
        revenue_in_range: inRange.reduce((s, v) => s + v.revenue, 0),
        promotions_consent: c.promotionsConsent,
        promotions_consent_at: c.promotionsConsentAt?.toISOString() ?? null,
        promotions_consent_source: c.promotionsConsentSource,
        promotions_revoked_at: c.promotionsRevokedAt?.toISOString() ?? null,
        consent_form_version: c.consentFormVersion,
      } satisfies Record<(typeof columns)[number], CsvValue>;
    });

    return toCsv(columns, rows);
  }

  // ── Finance ────────────────────────────────────────────────────────────────

  /** Quincenas overlapping [from, to] that have data (empty reports are auto-created by browsing) */
  private async financeReports(from: string, to: string) {
    const all = await this.finance.reportsWithSummary(Number(from.slice(0, 4)), Number(to.slice(0, 4)));
    return all
      .map((r) => ({ ...r, bounds: periodBounds(r.report.year, r.report.month, r.report.period) }))
      .filter((r) => r.bounds.start <= to && r.bounds.end >= from)
      .filter((r) => this.finance.hasRealData(r.report, r.summary));
  }

  private async financeQuincenas(from: string, to: string) {
    const reports = await this.financeReports(from, to);
    const columns = [
      'report_id', 'year', 'month', 'period', 'period_start', 'period_end', 'total_bruto', 'staff_payments',
      'staff_payments_pct', 'expenses', 'expenses_pct', 'total_neto', 'net_margin_pct', 'savings_pct', 'savings',
      'reinvestment_pct', 'reinvestment', 'supplies_pct', 'supplies_allocation', 'supplies_balance',
      'supplies_deductions', 'supplies_final', 'owner_pct', 'owner_salary_base', 'owner_deductions',
      'owner_carry_forward', 'owner_salary_net', 'notes',
    ] as const;

    const rows = reports.map(({ report, summary: s, bounds }) => ({
      report_id: report.id,
      year: report.year,
      month: report.month,
      period: report.period,
      period_start: bounds.start,
      period_end: bounds.end,
      total_bruto: s.totalBruto,
      staff_payments: s.totalStaffPayments,
      staff_payments_pct: pctOf(s.totalStaffPayments, s.totalBruto),
      expenses: s.totalExpenses,
      expenses_pct: pctOf(s.totalExpenses, s.totalBruto),
      total_neto: s.totalNeto,
      net_margin_pct: pctOf(s.totalNeto, s.totalBruto),
      savings_pct: s.savingsPct,
      savings: s.savings,
      reinvestment_pct: s.reinvestmentPct,
      reinvestment: s.reinvestment,
      supplies_pct: s.suppliesPct,
      supplies_allocation: s.suppliesAllocation,
      supplies_balance: s.suppliesBalance,
      supplies_deductions: s.suppliesDeductions,
      supplies_final: s.suppliesFinal,
      owner_pct: s.ownerPct,
      owner_salary_base: s.ownerSalaryBase,
      owner_deductions: s.ownerDeductions,
      owner_carry_forward: s.ownerCarryForward,
      owner_salary_net: s.ownerSalaryNet,
      notes: report.notes,
    } satisfies Record<(typeof columns)[number], CsvValue>));

    return toCsv(columns, rows);
  }

  private async financeMonthly(from: string, to: string) {
    const reports = await this.financeReports(from, to);
    const months = new Map<string, {
      year: number; month: number; periods: number[]; bruto: number; staff: number; expenses: number; neto: number;
      savings: number; reinvestment: number; supplies: number; ownerBase: number; ownerNet: number;
    }>();
    for (const { report, summary: s } of reports) {
      const key = `${report.year}-${String(report.month).padStart(2, '0')}`;
      const m = months.get(key) ?? {
        year: report.year, month: report.month, periods: [], bruto: 0, staff: 0, expenses: 0, neto: 0,
        savings: 0, reinvestment: 0, supplies: 0, ownerBase: 0, ownerNet: 0,
      };
      m.periods.push(report.period);
      m.bruto += s.totalBruto;
      m.staff += s.totalStaffPayments;
      m.expenses += s.totalExpenses;
      m.neto += s.totalNeto;
      m.savings += s.savings;
      m.reinvestment += s.reinvestment;
      m.supplies += s.suppliesAllocation;
      m.ownerBase += s.ownerSalaryBase;
      m.ownerNet += s.ownerSalaryNet;
      months.set(key, m);
    }

    const columns = [
      'month_key', 'year', 'month', 'quarter', 'quincenas_with_data', 'is_complete_month', 'total_bruto',
      'staff_payments', 'staff_payments_pct', 'expenses', 'expenses_pct', 'total_neto', 'net_margin_pct',
      'savings', 'reinvestment', 'supplies_allocation', 'owner_salary_base', 'owner_salary_net',
    ] as const;

    const rows = [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, m]) => ({
        month_key: key,
        year: m.year,
        month: m.month,
        quarter: Math.ceil(m.month / 3),
        quincenas_with_data: m.periods.length,
        is_complete_month: m.periods.length === 2,
        total_bruto: m.bruto,
        staff_payments: m.staff,
        staff_payments_pct: pctOf(m.staff, m.bruto),
        expenses: m.expenses,
        expenses_pct: pctOf(m.expenses, m.bruto),
        total_neto: m.neto,
        net_margin_pct: pctOf(m.neto, m.bruto),
        savings: m.savings,
        reinvestment: m.reinvestment,
        supplies_allocation: m.supplies,
        owner_salary_base: m.ownerBase,
        owner_salary_net: m.ownerNet,
      } satisfies Record<(typeof columns)[number], CsvValue>));

    return toCsv(columns, rows);
  }

  private async financeDailyIncome(from: string, to: string) {
    const reports = await this.financeReports(from, to);
    const columns = [
      'date', 'weekday', 'year', 'month', 'period', 'report_id', 'staff_id', 'staff_name', 'is_partner',
      'commission_pct', 'amount',
    ] as const;

    const rows = reports
      .flatMap(({ report }) =>
        report.entries.map((e) => {
          const date = e.date.toISOString().slice(0, 10); // @db.Date — already a calendar date
          return {
            date,
            weekday: isoWeekday(date),
            year: report.year,
            month: report.month,
            period: report.period,
            report_id: report.id,
            staff_id: e.staffId,
            staff_name: e.staff.user.fullName,
            is_partner: e.staff.isPartner,
            commission_pct: Number(e.staff.commissionPct ?? 0),
            amount: Number(e.amount),
          } satisfies Record<(typeof columns)[number], CsvValue>;
        }),
      )
      .filter((r) => r.date >= from && r.date <= to)
      .sort((a, b) => a.date.localeCompare(b.date) || a.staff_name.localeCompare(b.staff_name));

    return toCsv(columns, rows);
  }

  private async financeExpenses(from: string, to: string) {
    const reports = await this.financeReports(from, to);
    const columns = ['year', 'month', 'period', 'period_start', 'period_end', 'report_id', 'expense_name', 'amount'] as const;

    const rows = reports.flatMap(({ report, bounds }) =>
      report.expenses.map((e) => ({
        year: report.year,
        month: report.month,
        period: report.period,
        period_start: bounds.start,
        period_end: bounds.end,
        report_id: report.id,
        expense_name: e.name,
        amount: Number(e.amount),
      } satisfies Record<(typeof columns)[number], CsvValue>)),
    );

    return toCsv(columns, rows);
  }
}
