import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { BalanceSection, Pocket, PocketMovementKind } from '@studio/db';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceService } from './finance.service';
import { POCKETS, pocketLines, pocketState, type Movement } from './pockets';

export interface BalanceLine {
  section: BalanceSection;
  name: string;
  amount: number;
}

/** Lines offered the first time, before any balance sheet exists. */
export const STARTING_LINES: BalanceLine[] = [
  { section: BalanceSection.CURRENT_ASSET, name: 'Efectivo en caja', amount: 0 },
  { section: BalanceSection.CURRENT_ASSET, name: 'Cuentas de banco y billeteras digitales', amount: 0 },
  { section: BalanceSection.CURRENT_ASSET, name: 'Insumos en inventario', amount: 0 },
  { section: BalanceSection.FIXED_ASSET, name: 'Equipos y muebles', amount: 0 },
  { section: BalanceSection.CURRENT_LIABILITY, name: 'Proveedores por pagar', amount: 0 },
  { section: BalanceSection.CURRENT_LIABILITY, name: 'Pagos al equipo por hacer', amount: 0 },
  { section: BalanceSection.CURRENT_LIABILITY, name: 'Impuestos por pagar', amount: 0 },
  { section: BalanceSection.LONG_TERM_LIABILITY, name: 'Préstamos', amount: 0 },
];

/** Totals of a balance sheet. Equity is what remains of the assets once every debt is paid. */
export const balanceTotals = (lines: BalanceLine[]) => {
  const sum = (section: BalanceSection) =>
    lines.filter((l) => l.section === section).reduce((total, l) => total + l.amount, 0);
  const currentAssets = sum(BalanceSection.CURRENT_ASSET);
  const fixedAssets = sum(BalanceSection.FIXED_ASSET);
  const currentLiabilities = sum(BalanceSection.CURRENT_LIABILITY);
  const longTermLiabilities = sum(BalanceSection.LONG_TERM_LIABILITY);
  const assets = currentAssets + fixedAssets;
  const liabilities = currentLiabilities + longTermLiabilities;
  return { currentAssets, fixedAssets, assets, currentLiabilities, longTermLiabilities, liabilities, equity: assets - liabilities };
};

const monthEnd = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, '0')}-${String(new Date(Date.UTC(year, month, 0)).getUTCDate()).padStart(2, '0')}`;

const dayOf = (d: Date) => d.toISOString().slice(0, 10); // a @db.Date comes back at midnight UTC

const previousMonth = (year: number, month: number) => (month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 });

@Injectable()
export class BalanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly finance: FinanceService,
  ) {}

  private loadSheet(where: { year: number; month: number }) {
    return this.prisma.balanceSheet.findUnique({
      where: { year_month: where },
      include: { items: { orderBy: { position: 'asc' } } },
    });
  }

  private static lines(sheet: NonNullable<Awaited<ReturnType<BalanceService['loadSheet']>>>): BalanceLine[] {
    return sheet.items.map((i) => ({ section: i.section, name: i.name, amount: Number(i.amount) }));
  }

  /** Pockets data: every movement, and the fortnights from the opening balance on. */
  private async pocketData(untilYear: number) {
    const rows = await this.prisma.pocketMovement.findMany({ orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] });
    const movements = rows.map((m) => ({ ...m, date: dayOf(m.date), amount: Number(m.amount) }));
    const opening = movements.find((m) => m.kind === PocketMovementKind.OPENING);
    const fromYear = opening ? Number(opening.date.slice(0, 4)) : untilYear;
    const fortnights = opening && fromYear <= untilYear ? await this.finance.fortnights(fromYear, untilYear) : [];
    return { movements, fortnights };
  }

  /**
   * The balance sheet at the end of a month. When it was never saved, `lines` holds the latest earlier one
   * (or the starting lines) for her to update, and `saved` is false: nothing is stored until she saves.
   * Once there is an opening balance, `autoLines` holds what the app computes from the fortnights and the pockets.
   */
  async get(year: number, month: number) {
    const [sheet, earlier, prev, monthResult, yearSheets, pockets] = await Promise.all([
      this.loadSheet({ year, month }),
      this.prisma.balanceSheet.findFirst({
        where: { OR: [{ year: { lt: year } }, { year, month: { lt: month } }] },
        orderBy: [{ year: 'desc' }, { month: 'desc' }],
        include: { items: { orderBy: { position: 'asc' } } },
      }),
      this.loadSheet(previousMonth(year, month)),
      this.finance.monthResult(year, month),
      this.prisma.balanceSheet.findMany({ where: { year }, orderBy: { month: 'asc' }, include: { items: true } }),
      this.pocketData(year),
    ]);

    const auto = (y: number, m: number) => {
      const state = pocketState(pockets.fortnights, pockets.movements as Movement[], monthEnd(y, m));
      return { state, lines: state ? pocketLines(state) : [] };
    };
    const withAuto = (y: number, m: number, lines: BalanceLine[]) => balanceTotals([...lines, ...auto(y, m).lines]);

    const { state, lines: autoLines } = auto(year, month);
    const from = `${year}-${String(month).padStart(2, '0')}-01`;
    const lines = sheet ? BalanceService.lines(sheet) : earlier ? BalanceService.lines(earlier) : STARTING_LINES;
    const prevMonth = previousMonth(year, month);
    return {
      year,
      month,
      saved: !!sheet,
      notes: sheet?.notes ?? '',
      updatedAt: sheet?.updatedAt ?? null,
      copiedFrom: !sheet && earlier ? { year: earlier.year, month: earlier.month } : null,
      lines,
      autoLines,
      totals: balanceTotals([...lines, ...autoLines]),
      previous: prev ? { ...prevMonth, totals: withAuto(prevMonth.year, prevMonth.month, BalanceService.lines(prev)) } : null,
      monthResult,
      trend: yearSheets.map((s) => ({ month: s.month, ...withAuto(year, s.month, BalanceService.lines(s)) })),
      pockets: {
        start: state?.start ?? pockets.movements.find((m) => m.kind === PocketMovementKind.OPENING)?.date ?? null,
        opening: state?.openingBalances ?? null,
        balances: state?.balances ?? null,
        movements: pockets.movements
          .filter((m) => m.kind !== PocketMovementKind.OPENING && m.date >= from && m.date <= monthEnd(year, month))
          .map(({ id, date, pocket, kind, amount, note, isEquipment }) => ({ id, date, pocket, kind, amount, note, isEquipment })),
      },
    };
  }

  async save(year: number, month: number, items: BalanceLine[], notes?: string) {
    const lines = items.map((i) => ({ ...i, name: i.name.trim() }));
    await this.prisma.$transaction(async (tx) => {
      const sheet = await tx.balanceSheet.upsert({
        where: { year_month: { year, month } },
        create: { year, month, notes: notes ?? null },
        update: notes === undefined ? {} : { notes },
      });
      await tx.balanceItem.deleteMany({ where: { sheetId: sheet.id } });
      await tx.balanceItem.createMany({
        data: lines.map((l, position) => ({ sheetId: sheet.id, section: l.section, name: l.name, amount: l.amount, position })),
      });
      // upsert does not touch updatedAt when only the lines change
      await tx.balanceSheet.update({ where: { id: sheet.id }, data: { updatedAt: new Date() } });
    });
    return this.get(year, month);
  }

  // ── Pockets ──────────────────────────────────────────────────────────────

  /** Sets the real balance of every pocket on a day; the fortnights after it are added on top. */
  async setOpening(date: string, balances: Record<Pocket, number>) {
    const earlier = await this.prisma.pocketMovement.findFirst({
      where: { kind: { not: PocketMovementKind.OPENING }, date: { lte: new Date(date) } },
    });
    if (earlier) throw new BadRequestException('Hay movimientos de los bolsillos en esa fecha o antes: elige un día anterior a todos');
    await this.prisma.$transaction([
      this.prisma.pocketMovement.deleteMany({ where: { kind: PocketMovementKind.OPENING } }),
      this.prisma.pocketMovement.createMany({
        data: POCKETS.map((pocket) => ({ date: new Date(date), pocket, kind: PocketMovementKind.OPENING, amount: balances[pocket] ?? 0 })),
      }),
    ]);
    return { ok: true };
  }

  async addMovement(m: { date: string; pocket: Pocket; kind: 'IN' | 'OUT'; amount: number; note?: string; isEquipment?: boolean }) {
    const opening = await this.prisma.pocketMovement.findFirst({ where: { kind: PocketMovementKind.OPENING } });
    if (!opening) throw new BadRequestException('Primero escribe el saldo inicial de los bolsillos');
    if (m.date <= dayOf(opening.date)) {
      throw new BadRequestException(`La fecha debe ser posterior al saldo inicial (${dayOf(opening.date)})`);
    }
    return this.prisma.pocketMovement.create({
      data: {
        date: new Date(m.date),
        pocket: m.pocket,
        kind: m.kind,
        amount: m.amount,
        note: m.note?.trim() || null,
        isEquipment: m.kind === 'OUT' && !!m.isEquipment,
      },
    });
  }

  async removeMovement(id: string) {
    const found = await this.prisma.pocketMovement.findFirst({ where: { id, kind: { not: PocketMovementKind.OPENING } } });
    if (!found) throw new NotFoundException('No se encontró el movimiento');
    await this.prisma.pocketMovement.delete({ where: { id } });
    return { ok: true };
  }
}
