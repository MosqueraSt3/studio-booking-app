import { BalanceSection, Pocket, PocketMovementKind } from '@studio/db';

/** What one fortnight put into each pocket, from its report. `end` is its last day, YYYY-MM-DD. */
export interface Fortnight {
  end: string;
  savings: number;
  reinvestment: number;
  suppliesAllocation: number;
  suppliesDeductions: number;
  ownerSalaryBase: number;
  ownerDeductions: number;
  ownerWithdrawn: number;
  staffPayments: number;
  staffPaid: boolean;
}

/** `date` is YYYY-MM-DD. */
export interface Movement {
  date: string;
  pocket: Pocket;
  kind: PocketMovementKind;
  amount: number;
  isEquipment: boolean;
}

export const POCKETS: Pocket[] = [Pocket.SAVINGS, Pocket.REINVESTMENT, Pocket.SUPPLIES, Pocket.SALARY, Pocket.AVAILABLE];

export const POCKET_NAMES: Record<Pocket, string> = {
  SAVINGS: 'Bolsillo de ahorro',
  REINVESTMENT: 'Bolsillo de reinversión',
  SUPPLIES: 'Bolsillo de insumos',
  SALARY: 'Bolsillo de los socios',
  AVAILABLE: 'Plata fuera de los bolsillos',
};

const zero = (): Record<Pocket, number> => ({ SAVINGS: 0, REINVESTMENT: 0, SUPPLIES: 0, SALARY: 0, AVAILABLE: 0 });

/**
 * What should be in each pocket at the end of `until` (YYYY-MM-DD): the opening balance, plus what each later
 * fortnight assigned to it, plus or minus the movements after the opening. Null before there is an opening balance.
 *
 * The commissions of a fortnight not marked as paid stay outside the pockets and are owed to the team.
 * The partners' pocket (SALARY: the net left after the other pockets) keeps what was assigned and not withdrawn.
 */
export const pocketState = (fortnights: Fortnight[], movements: Movement[], until: string) => {
  const opening = movements.filter((m) => m.kind === PocketMovementKind.OPENING);
  if (opening.length === 0) return null;
  const start = opening[0].date;
  if (until < start) return null;

  const balances = zero();
  const openingBalances = zero();
  for (const o of opening) {
    balances[o.pocket] += o.amount;
    openingBalances[o.pocket] += o.amount;
  }

  let unpaidCommissions = 0;
  for (const f of fortnights) {
    if (f.end <= start || f.end > until) continue;
    balances.SAVINGS += f.savings;
    balances.REINVESTMENT += f.reinvestment;
    balances.SUPPLIES += f.suppliesAllocation - f.suppliesDeductions;
    balances.SALARY += f.ownerSalaryBase - f.ownerDeductions - f.ownerWithdrawn;
    if (!f.staffPaid) {
      balances.AVAILABLE += f.staffPayments;
      unpaidCommissions += f.staffPayments;
    }
  }

  let equipment = 0;
  for (const m of movements) {
    if (m.kind === PocketMovementKind.OPENING || m.date <= start || m.date > until) continue;
    balances[m.pocket] += m.kind === PocketMovementKind.IN ? m.amount : -m.amount;
    if (m.kind === PocketMovementKind.OUT && m.isEquipment) equipment += m.amount;
  }

  return { start, openingBalances, balances, equipment, unpaidCommissions };
};

export type PocketState = NonNullable<ReturnType<typeof pocketState>>;

/** The balance sheet lines the app fills in by itself. */
export const pocketLines = (state: PocketState) => [
  ...POCKETS.map((pocket) => ({ section: BalanceSection.CURRENT_ASSET, name: POCKET_NAMES[pocket], amount: state.balances[pocket] })),
  ...(state.equipment > 0
    ? [{ section: BalanceSection.FIXED_ASSET, name: 'Equipos comprados con los bolsillos', amount: state.equipment }]
    : []),
  ...(state.unpaidCommissions > 0
    ? [{ section: BalanceSection.CURRENT_LIABILITY, name: 'Pagos al equipo sin hacer', amount: state.unpaidCommissions }]
    : []),
];
