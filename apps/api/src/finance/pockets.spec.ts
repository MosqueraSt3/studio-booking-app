import { BalanceSection, Pocket, PocketMovementKind } from '@studio/db';
import { pocketLines, pocketState, type Fortnight, type Movement } from './pockets';

const fortnight = (end: string, extra: Partial<Fortnight> = {}): Fortnight => ({
  end,
  savings: 100_000,
  reinvestment: 100_000,
  suppliesAllocation: 200_000,
  suppliesDeductions: 50_000,
  ownerSalaryBase: 600_000,
  ownerDeductions: 0,
  ownerWithdrawn: 600_000,
  staffPayments: 300_000,
  staffPaid: true,
  ...extra,
});

const move = (date: string, pocket: Pocket, kind: PocketMovementKind, amount: number, isEquipment = false): Movement => ({
  date,
  pocket,
  kind,
  amount,
  isEquipment,
});

const opening = (date: string, amounts: Partial<Record<Pocket, number>>) =>
  Object.entries(amounts).map(([pocket, amount]) => move(date, pocket as Pocket, PocketMovementKind.OPENING, amount ?? 0));

describe('pocketState', () => {
  it('is empty until there is an opening balance', () => {
    expect(pocketState([fortnight('2027-01-15')], [], '2027-01-31')).toBeNull();
    expect(pocketState([], opening('2026-12-31', { SAVINGS: 1 }), '2026-11-30')).toBeNull();
  });

  it('adds what every later fortnight put in each pocket to the opening balance', () => {
    const state = pocketState(
      [fortnight('2026-12-31'), fortnight('2027-01-15'), fortnight('2027-01-31'), fortnight('2027-02-15')],
      opening('2026-12-31', { SAVINGS: 1_000_000, AVAILABLE: 50_000 }),
      '2027-01-31',
    )!;
    // Only January: the December fortnight is already in the opening balance, February is later
    expect(state.balances).toEqual({
      SAVINGS: 1_200_000,
      REINVESTMENT: 200_000,
      SUPPLIES: 300_000,
      SALARY: 0,
      AVAILABLE: 50_000,
    });
    expect(state.unpaidCommissions).toBe(0);
  });

  it('keeps unpaid commissions outside the pockets and owes them', () => {
    const state = pocketState(
      [fortnight('2027-01-15', { staffPaid: false })],
      opening('2026-12-31', {}).concat(move('2026-12-31', Pocket.SAVINGS, PocketMovementKind.OPENING, 0)),
      '2027-01-31',
    )!;
    expect(state.balances.AVAILABLE).toBe(300_000);
    expect(state.unpaidCommissions).toBe(300_000);
    expect(pocketLines(state)).toContainEqual({
      section: BalanceSection.CURRENT_LIABILITY,
      name: 'Pagos al equipo sin hacer',
      amount: 300_000,
    });
  });

  it('keeps the salary not withdrawn in its pocket', () => {
    const state = pocketState(
      [fortnight('2027-01-15', { ownerWithdrawn: 400_000, ownerDeductions: 50_000 })],
      opening('2026-12-31', { SALARY: 0 }),
      '2027-01-31',
    )!;
    expect(state.balances.SALARY).toBe(150_000);
  });

  it('moves an equipment purchase from reinvestment to equipment', () => {
    const state = pocketState(
      [],
      [
        ...opening('2026-12-31', { REINVESTMENT: 2_000_000 }),
        move('2027-01-10', Pocket.REINVESTMENT, PocketMovementKind.OUT, 1_500_000, true),
        move('2027-01-12', Pocket.SAVINGS, PocketMovementKind.IN, 100_000),
        move('2027-02-01', Pocket.REINVESTMENT, PocketMovementKind.OUT, 300_000),
      ],
      '2027-01-31',
    )!;
    expect(state.balances.REINVESTMENT).toBe(500_000);
    expect(state.balances.SAVINGS).toBe(100_000);
    expect(state.equipment).toBe(1_500_000);
    const lines = pocketLines(state);
    expect(lines).toContainEqual({ section: BalanceSection.FIXED_ASSET, name: 'Equipos comprados con los bolsillos', amount: 1_500_000 });
    expect(lines.filter((l) => l.section === BalanceSection.CURRENT_ASSET)).toHaveLength(5);
  });
});
