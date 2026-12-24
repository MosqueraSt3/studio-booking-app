import { BalanceSection } from '@studio/db';
import type { PrismaService } from '../prisma/prisma.service';
import type { FinanceService } from './finance.service';
import { BalanceService, STARTING_LINES, balanceTotals } from './balance.service';

const { CURRENT_ASSET, FIXED_ASSET, CURRENT_LIABILITY, LONG_TERM_LIABILITY } = BalanceSection;

const item = (section: BalanceSection, name: string, amount: number, position = 0) => ({ section, name, amount, position });

const sheet = (year: number, month: number, items: ReturnType<typeof item>[]) => ({
  id: `${year}-${month}`,
  year,
  month,
  notes: null,
  updatedAt: new Date('2026-12-21T15:00:00Z'),
  items,
});

const serviceWith = (sheets: ReturnType<typeof sheet>[]) => {
  const key = (s: { year: number; month: number }) => s.year * 100 + s.month;
  const balanceSheet = {
    findUnique: ({ where }: { where: { year_month: { year: number; month: number } } }) =>
      Promise.resolve(sheets.find((s) => key(s) === key(where.year_month)) ?? null),
    findFirst: ({ where }: { where: { OR: [{ year: { lt: number } }, { year: number; month: { lt: number } }] } }) => {
      const limit = where.OR[1].year * 100 + where.OR[1].month.lt;
      const earlier = sheets.filter((s) => key(s) < limit).sort((a, b) => key(b) - key(a));
      return Promise.resolve(earlier[0] ?? null);
    },
    findMany: ({ where }: { where: { year: number } }) => Promise.resolve(sheets.filter((s) => s.year === where.year)),
  };
  const finance = {
    monthResult: () => Promise.resolve({ net: 0, staffPayments: 0, suppliesFund: null }),
    fortnights: () => Promise.resolve([]),
  };
  const pocketMovement = { findMany: () => Promise.resolve([]) };
  return new BalanceService({ balanceSheet, pocketMovement } as unknown as PrismaService, finance as unknown as FinanceService);
};

describe('balanceTotals', () => {
  it('subtracts every debt from every asset', () => {
    const totals = balanceTotals([
      { section: CURRENT_ASSET, name: 'Banco', amount: 3_000_000 },
      { section: CURRENT_ASSET, name: 'Insumos', amount: 800_000 },
      { section: FIXED_ASSET, name: 'Camilla', amount: 1_200_000 },
      { section: CURRENT_LIABILITY, name: 'Proveedor', amount: 500_000 },
      { section: LONG_TERM_LIABILITY, name: 'Préstamo', amount: 2_000_000 },
    ]);
    expect(totals).toEqual({
      currentAssets: 3_800_000,
      fixedAssets: 1_200_000,
      assets: 5_000_000,
      currentLiabilities: 500_000,
      longTermLiabilities: 2_000_000,
      liabilities: 2_500_000,
      equity: 2_500_000,
    });
  });

  it('shows negative equity when debts are larger', () => {
    expect(balanceTotals([{ section: LONG_TERM_LIABILITY, name: 'Préstamo', amount: 1_000 }]).equity).toBe(-1_000);
  });
});

describe('BalanceService.get', () => {
  it('offers the starting lines when nothing was saved yet', async () => {
    const result = await serviceWith([]).get(2026, 12);
    expect(result.saved).toBe(false);
    expect(result.copiedFrom).toBeNull();
    expect(result.lines).toEqual(STARTING_LINES);
  });

  it('starts an unsaved month from the latest earlier one, across the new year', async () => {
    const service = serviceWith([sheet(2026, 11, [item(CURRENT_ASSET, 'Banco', 2_000_000)])]);
    const result = await service.get(2027, 1);
    expect(result.saved).toBe(false);
    expect(result.copiedFrom).toEqual({ year: 2026, month: 11 });
    expect(result.lines).toEqual([{ section: CURRENT_ASSET, name: 'Banco', amount: 2_000_000 }]);
    // December was skipped, so there is no month right before to compare with
    expect(result.previous).toBeNull();
  });

  it('compares a saved month with the one right before', async () => {
    const service = serviceWith([
      sheet(2026, 11, [item(CURRENT_ASSET, 'Banco', 2_000_000)]),
      sheet(2026, 12, [item(CURRENT_ASSET, 'Banco', 2_500_000), item(CURRENT_LIABILITY, 'Proveedor', 100_000, 1)]),
    ]);
    const result = await service.get(2026, 12);
    expect(result.saved).toBe(true);
    expect(result.totals.equity).toBe(2_400_000);
    expect(result.previous?.totals.equity).toBe(2_000_000);
    expect(result.trend.map((t) => [t.month, t.equity])).toEqual([
      [11, 2_000_000],
      [12, 2_400_000],
    ]);
  });
});
