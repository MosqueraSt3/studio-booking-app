import { Injectable, NotFoundException } from '@nestjs/common';
import { dayEnd, dayKey, dayStart } from '../common/utils/studio-time';
import { PrismaService } from '../prisma/prisma.service';
import type { Fortnight } from './pockets';

type FullReport = Awaited<ReturnType<FinanceService['loadReport']>>;

/** Fixed expenses are carried over automatically starting with this period (2nd fortnight of Nov 2026). */
const CARRY_OVER_FROM = { year: 2026, month: 11, period: 2 };

const periodKey = (p: { year: number; month: number; period: number }) =>
  (p.year * 100 + p.month) * 10 + p.period;

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Own income ─────────────────────────────────────────────────────────────

  /** The signed-in professional's income per fortnight of a year, and her commission. Nothing about anyone else. */
  async myIncome(userId: string, year: number) {
    const staff = await this.prisma.staff.findUnique({
      where: { userId },
      select: { id: true, isPartner: true, commissionPct: true },
    });
    if (!staff) {
      return { year, isPartner: false, commissionPct: 0, total: 0, totalPayment: 0, periods: [] };
    }

    const entries = await this.prisma.dailyIncome.findMany({
      where: { staffId: staff.id, report: { year } },
      select: { date: true, amount: true, report: { select: { month: true, period: true } } },
      orderBy: { date: 'asc' },
    });

    const commissionPct = Number(staff.commissionPct ?? 0);
    const periods = new Map<
      number,
      { month: number; period: number; total: number; days: Array<{ date: string; amount: number }> }
    >();
    for (const e of entries) {
      const key = e.report.month * 10 + e.report.period;
      if (!periods.has(key)) {
        periods.set(key, { month: e.report.month, period: e.report.period, total: 0, days: [] });
      }
      const p = periods.get(key)!;
      const amount = Number(e.amount);
      p.total += amount;
      p.days.push({ date: e.date.toISOString().slice(0, 10), amount });
    }

    // Same rounding as calculateSummary's staffPayments; partners are not paid a commission.
    const rows = [...periods.entries()]
      .sort(([a], [b]) => a - b)
      .map(([, p]) => ({
        ...p,
        payment: staff.isPartner ? null : Math.round(p.total * (commissionPct / 100)),
      }));

    return {
      year,
      isPartner: staff.isPartner,
      commissionPct,
      total: rows.reduce((s, p) => s + p.total, 0),
      totalPayment: rows.reduce((s, p) => s + (p.payment ?? 0), 0),
      periods: rows,
    };
  }

  // ── Reports ────────────────────────────────────────────────────────────────

  async listReports(year: number, month: number) {
    return this.prisma.financialReport.findMany({
      where: { year, month },
      include: { config: true },
      orderBy: { period: 'asc' },
    });
  }

  async ensureReport(year: number, month: number, period: number) {
    let report = await this.loadReport({ year, month, period });

    if (!report) {
      await this.prisma.financialReport.create({
        data: {
          year,
          month,
          period,
          config: {
            create: {
              savingsPct: 10,
              reinvestmentPct: 10,
              suppliesPct: period === 1 ? 24 : 15,
            },
          },
        },
      });
      report = await this.loadReport({ year, month, period });
    }

    if (!report!.expensesInitialized && periodKey(report!) >= periodKey(CARRY_OVER_FROM)) {
      await this.carryOverExpenses(report!);
      report = await this.loadReport({ id: report!.id });
    }

    return this.withSummary(report!);
  }

  /**
   * Copies the fixed expenses of the same fortnight (1st or 2nd) of the closest earlier month that has
   * any: each fortnight pays different fixed expenses, so the 1st of December copies the 1st of November.
   * With no such fortnight nothing is copied (empty is better than wrong).
   * Runs once per report: afterwards the user edits, adds or removes them freely.
   */
  private async carryOverExpenses(report: { id: string; year: number; month: number; period: number }) {
    const { year, month, period } = report;
    const source = await this.prisma.financialReport.findFirst({
      where: {
        period,
        expenses: { some: {} },
        OR: [{ year: { lt: year } }, { year, month: { lt: month } }],
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      include: { expenses: { orderBy: { id: 'asc' } } },
    });

    await this.prisma.$transaction([
      ...(source?.expenses ?? []).map((e) =>
        this.prisma.reportExpense.create({ data: { reportId: report.id, name: e.name, amount: e.amount } }),
      ),
      this.prisma.financialReport.update({ where: { id: report.id }, data: { expensesInitialized: true } }),
    ]);
  }

  async updateNotes(id: string, notes: string) {
    const report = await this.prisma.financialReport.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('No se encontró el reporte');
    await this.prisma.financialReport.update({ where: { id }, data: { notes } });
    return this.withSummary((await this.loadReport({ id }))!);
  }

  // ── Entries ────────────────────────────────────────────────────────────────

  async upsertEntries(
    reportId: string,
    entries: Array<{ staffId: string; date: string; amount: number }>,
  ) {
    const report = await this.prisma.financialReport.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('No se encontró el reporte');

    await this.prisma.$transaction(
      entries.map((e) =>
        this.prisma.dailyIncome.upsert({
          where: {
            reportId_staffId_date: {
              reportId,
              staffId: e.staffId,
              date: new Date(e.date),
            },
          },
          update: { amount: e.amount },
          create: {
            reportId,
            staffId: e.staffId,
            date: new Date(e.date),
            amount: e.amount,
          },
        }),
      ),
    );

    return this.withSummary((await this.loadReport({ id: reportId }))!);
  }

  // ── Expenses ───────────────────────────────────────────────────────────────

  async replaceExpenses(
    reportId: string,
    expenses: Array<{ name: string; amount: number }>,
  ) {
    const report = await this.prisma.financialReport.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('No se encontró el reporte');

    await this.prisma.$transaction([
      this.prisma.reportExpense.deleteMany({ where: { reportId } }),
      ...expenses.map((e) =>
        this.prisma.reportExpense.create({ data: { reportId, name: e.name, amount: e.amount } }),
      ),
      this.prisma.financialReport.update({ where: { id: reportId }, data: { expensesInitialized: true } }),
    ]);

    return this.withSummary((await this.loadReport({ id: reportId }))!);
  }

  // ── Config ─────────────────────────────────────────────────────────────────

  async updateConfig(
    reportId: string,
    data: {
      savingsPct?: number;
      reinvestmentPct?: number;
      suppliesPct?: number;
      suppliesBalance?: number;
      suppliesDeductions?: number;
      ownerDeductions?: number;
      ownerCarryForward?: number;
      staffPaid?: boolean;
      ownerWithdrawn?: number;
    },
  ) {
    const report = await this.prisma.financialReport.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('No se encontró el reporte');

    await this.prisma.reportConfig.upsert({
      where: { reportId },
      update: data,
      create: { reportId, ...data },
    });

    return this.withSummary((await this.loadReport({ id: reportId }))!);
  }

  // ── Bookings preview ──────────────────────────────────────────────────────

  async bookingsPreview(year: number, month: number, period: number) {
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const from = dayStart(`${monthKey}-${period === 1 ? '01' : '16'}`);
    const to = dayEnd(`${monthKey}-${period === 1 ? 15 : lastDay}`);

    const bookings = await this.prisma.booking.findMany({
      where: { status: 'COMPLETED', startsAt: { gte: from, lte: to } },
      select: { staffId: true, priceCharged: true, fineAmount: true, startsAt: true },
    });

    const result: Record<string, Record<string, number>> = {};
    for (const b of bookings) {
      const dateKey = dayKey(b.startsAt);
      if (!result[dateKey]) result[dateKey] = {};
      result[dateKey][b.staffId] = (result[dateKey][b.staffId] ?? 0) + Number(b.priceCharged) + Number(b.fineAmount);
    }
    return result;
  }

  // ── Annual overview ───────────────────────────────────────────────────────

  async annualOverview(year: number) {
    const [reports, prevYearReports] = await Promise.all([
      this.loadReportsForYear(year),
      this.loadReportsForYear(year - 1),
    ]);

    const emptyTotals = () => ({
      totalBruto: 0,
      totalStaffPayments: 0,
      totalExpenses: 0,
      totalNeto: 0,
      savings: 0,
      reinvestment: 0,
      suppliesAllocation: 0,
      ownerSalaryBase: 0,
      ownerSalaryNet: 0,
    });
    type Totals = ReturnType<typeof emptyTotals>;

    const addInto = (target: Totals, source: Totals) => {
      for (const key of Object.keys(target) as Array<keyof Totals>) target[key] += source[key];
    };

    const withRatios = (t: Totals) => {
      const pct = (n: number) => (t.totalBruto > 0 ? Math.round((n / t.totalBruto) * 1000) / 10 : 0);
      return {
        ...t,
        staffPaymentsPct: pct(t.totalStaffPayments),
        expensesPct: pct(t.totalExpenses),
        netMarginPct: pct(t.totalNeto),
      };
    };

    const growthPct = (current: number, previous: number) =>
      previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;

    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      periods: [] as number[],
      totals: emptyTotals(),
    }));
    const staffYear = new Map<string, { id: string; name: string; isPartner: boolean; total: number; payment: number }>();

    for (const report of reports) {
      const s = this.calculateSummary(report);
      // Browsing the quincenal view auto-creates reports (with carried-over fixed expenses) —
      // only count periods with real data
      if (!this.hasRealData(report, s)) continue;
      const m = months[report.month - 1];
      m.periods.push(report.period);
      addInto(m.totals, {
        totalBruto: s.totalBruto,
        totalStaffPayments: s.totalStaffPayments,
        totalExpenses: s.totalExpenses,
        totalNeto: s.totalNeto,
        savings: s.savings,
        reinvestment: s.reinvestment,
        suppliesAllocation: s.suppliesAllocation,
        ownerSalaryBase: s.ownerSalaryBase,
        ownerSalaryNet: s.ownerSalaryNet,
      });

      for (const st of s.staffTotals) {
        const acc = staffYear.get(st.id) ?? { id: st.id, name: st.name, isPartner: st.isPartner, total: 0, payment: 0 };
        acc.total += st.total;
        acc.payment += s.staffPayments.find((p) => p.id === st.id)?.payment ?? 0;
        staffYear.set(st.id, acc);
      }
    }

    const prevYearBruto = Array.from({ length: 12 }, () => 0);
    for (const report of prevYearReports) {
      prevYearBruto[report.month - 1] += this.calculateSummary(report).totalBruto;
    }

    const monthRows = months.map((m, i) => {
      const prevMonthBruto = i > 0 ? months[i - 1].totals.totalBruto : null;
      return {
        month: m.month,
        quarter: Math.floor(i / 3) + 1,
        periods: m.periods.sort(),
        ...withRatios(m.totals),
        momGrowthPct: prevMonthBruto === null ? null : growthPct(m.totals.totalBruto, prevMonthBruto),
        prevYearBruto: prevYearBruto[i],
        yoyGrowthPct: growthPct(m.totals.totalBruto, prevYearBruto[i]),
      };
    });

    const quarters = [1, 2, 3, 4].map((q) => {
      const totals = emptyTotals();
      let prevYear = 0;
      const qMonths = monthRows.filter((m) => m.quarter === q);
      for (const m of months.slice((q - 1) * 3, q * 3)) addInto(totals, m.totals);
      for (const m of qMonths) prevYear += m.prevYearBruto;
      return {
        quarter: q,
        monthsWithData: qMonths.filter((m) => m.periods.length > 0).length,
        ...withRatios(totals),
        prevYearBruto: prevYear,
        yoyGrowthPct: growthPct(totals.totalBruto, prevYear),
      };
    });

    const yearTotals = emptyTotals();
    for (const m of months) addInto(yearTotals, m.totals);
    const prevYearTotal = prevYearBruto.reduce((a, b) => a + b, 0);
    const monthsWithData = monthRows.filter((m) => m.periods.length > 0).length;

    return {
      year,
      months: monthRows,
      quarters,
      totals: {
        ...withRatios(yearTotals),
        monthsWithData,
        avgMonthlyBruto: monthsWithData > 0 ? Math.round(yearTotals.totalBruto / monthsWithData) : 0,
        prevYearBruto: prevYearTotal,
        yoyGrowthPct: growthPct(yearTotals.totalBruto, prevYearTotal),
      },
      staff: [...staffYear.values()]
        .map((s) => ({
          ...s,
          sharePct: yearTotals.totalBruto > 0 ? Math.round((s.total / yearTotals.totalBruto) * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.total - a.total),
    };
  }

  /**
   * What the fortnightly reports say about one month, to help fill in its balance sheet:
   * the net result, what the team earned and the supplies fund at the end of the month.
   */
  async monthResult(year: number, month: number) {
    const reports = (await this.loadReportsForYear(year)).filter((r) => r.month === month);
    let net = 0;
    let staffPayments = 0;
    let suppliesFund: number | null = null;
    for (const report of reports.sort((a, b) => a.period - b.period)) {
      const s = this.calculateSummary(report);
      if (!this.hasRealData(report, s)) continue;
      net += s.totalNeto;
      staffPayments += s.totalStaffPayments;
      suppliesFund = s.suppliesFinal;
    }
    return { net, staffPayments, suppliesFund };
  }

  /**
   * Every fortnight with real data between two years, with what went into each pocket
   * and whether its commissions were paid. Feeds the pockets of the balance sheet.
   */
  async fortnights(fromYear: number, toYear: number): Promise<Fortnight[]> {
    const reports = await this.loadReportsForYears(fromYear, toYear);
    return reports.flatMap((report) => {
      const s = this.calculateSummary(report);
      if (!this.hasRealData(report, s)) return [];
      const lastDay = report.period === 1 ? 15 : new Date(Date.UTC(report.year, report.month, 0)).getUTCDate();
      return [
        {
          end: `${report.year}-${String(report.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
          savings: s.savings,
          reinvestment: s.reinvestment,
          suppliesAllocation: s.suppliesAllocation,
          suppliesDeductions: s.suppliesDeductions,
          ownerSalaryBase: s.ownerSalaryBase,
          ownerDeductions: s.ownerDeductions,
          ownerWithdrawn: Number(report.config?.ownerWithdrawn ?? 0),
          staffPayments: s.totalStaffPayments,
          staffPaid: report.config?.staffPaid ?? false,
        },
      ];
    });
  }

  // ── Export support ────────────────────────────────────────────────────────

  /** Reports (with incomes, expenses, config and computed summary) for the given years, oldest first */
  async reportsWithSummary(fromYear: number, toYear: number) {
    const reports = await this.loadReportsForYears(fromYear, toYear);
    return reports.map((report) => ({ report, summary: this.calculateSummary(report) }));
  }

  /**
   * Browsing the quincenal view auto-creates reports, and from CARRY_OVER_FROM on they come
   * pre-filled with fixed expenses — so a period only counts once it has income
   * (before the cutoff, manually typed expenses alone still count).
   */
  hasRealData(
    report: { year: number; month: number; period: number },
    summary: { totalBruto: number; totalExpenses: number },
  ) {
    if (summary.totalBruto !== 0) return true;
    return summary.totalExpenses !== 0 && periodKey(report) < periodKey(CARRY_OVER_FROM);
  }

  // ── Internals ──────────────────────────────────────────────────────────────

  private loadReportsForYear(year: number) {
    return this.loadReportsForYears(year, year);
  }

  private loadReportsForYears(fromYear: number, toYear: number) {
    return this.prisma.financialReport.findMany({
      where: { year: { gte: fromYear, lte: toYear } },
      include: {
        entries: {
          include: { staff: { select: { id: true, isPartner: true, commissionPct: true, user: { select: { fullName: true } } } } },
        },
        expenses: true,
        config: true,
      },
      orderBy: [{ month: 'asc' }, { period: 'asc' }],
    });
  }

  private loadReport(where: { id?: string; year?: number; month?: number; period?: number }) {
    const filter = where.id
      ? { id: where.id }
      : { year_month_period: { year: where.year!, month: where.month!, period: where.period! } };

    return this.prisma.financialReport.findUnique({
      where: filter as Parameters<typeof this.prisma.financialReport.findUnique>[0]['where'],
      include: {
        entries: {
          include: { staff: { select: { id: true, isPartner: true, commissionPct: true, user: { select: { fullName: true } } } } },
          orderBy: { date: 'asc' },
        },
        expenses: { orderBy: { id: 'asc' } },
        config: true,
      },
    });
  }

  private withSummary(report: NonNullable<FullReport>) {
    return { ...report, summary: this.calculateSummary(report) };
  }

  private calculateSummary(report: NonNullable<FullReport>) {
    const staffMap = new Map<
      string,
      { id: string; name: string; isPartner: boolean; commissionPct: number; total: number }
    >();

    for (const entry of report.entries) {
      const s = entry.staff;
      if (!staffMap.has(s.id)) {
        staffMap.set(s.id, {
          id: s.id,
          name: s.user.fullName,
          isPartner: s.isPartner,
          commissionPct: Number(s.commissionPct ?? 0),
          total: 0,
        });
      }
      staffMap.get(s.id)!.total += Number(entry.amount);
    }

    const staffTotals = [...staffMap.values()];
    const totalBruto = staffTotals.reduce((s, c) => s + c.total, 0);

    const staffPayments = staffTotals
      .filter((c) => !c.isPartner)
      .map((c) => ({
        id: c.id,
        name: c.name,
        total: c.total,
        commissionPct: c.commissionPct,
        payment: Math.round(c.total * (c.commissionPct / 100)),
      }));

    const totalStaffPayments = staffPayments.reduce((s, c) => s + c.payment, 0);
    const totalAfterPayments = totalBruto - totalStaffPayments;

    const totalExpenses = report.expenses.reduce((s, e) => s + Number(e.amount), 0);
    const totalNeto = totalAfterPayments - totalExpenses;

    const cfg = report.config;
    const savingsPct = Number(cfg?.savingsPct ?? 10);
    const reinvestmentPct = Number(cfg?.reinvestmentPct ?? 10);
    const suppliesPct = Number(cfg?.suppliesPct ?? (report.period === 1 ? 24 : 15));
    const ownerPct = Math.max(0, 100 - savingsPct - reinvestmentPct - suppliesPct);

    const savings = Math.round(totalNeto * (savingsPct / 100));
    const reinvestment = Math.round(totalNeto * (reinvestmentPct / 100));
    const suppliesAllocation = Math.round(totalNeto * (suppliesPct / 100));
    const ownerSalaryBase = Math.round(totalNeto * (ownerPct / 100));

    const suppliesBalance = Number(cfg?.suppliesBalance ?? 0);
    const suppliesDeductions = Number(cfg?.suppliesDeductions ?? 0);
    const suppliesFinal = suppliesBalance + suppliesAllocation - suppliesDeductions;

    const ownerDeductions = Number(cfg?.ownerDeductions ?? 0);
    const ownerCarryForward = Number(cfg?.ownerCarryForward ?? 0);
    const ownerSalaryNet = ownerSalaryBase - ownerDeductions + ownerCarryForward;

    return {
      staffTotals,
      totalBruto,
      staffPayments,
      totalStaffPayments,
      totalAfterPayments,
      totalExpenses,
      totalNeto,
      savingsPct,
      savings,
      reinvestmentPct,
      reinvestment,
      suppliesPct,
      ownerPct,
      suppliesAllocation,
      suppliesBalance,
      suppliesDeductions,
      suppliesFinal,
      ownerSalaryBase,
      ownerDeductions,
      ownerCarryForward,
      ownerSalaryNet,
    };
  }
}
