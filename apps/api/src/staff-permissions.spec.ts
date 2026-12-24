import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserRole } from '@studio/types';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { ExportsController } from './exports/exports.controller';
import { ExportsService } from './exports/exports.service';
import { FinanceController } from './finance/finance.controller';
import { FinanceService } from './finance/finance.service';
import { BalanceService } from './finance/balance.service';
import { StaffController } from './staff/staff.controller';
import { StaffService } from './staff/staff.service';

// Issue #33: a STAFF professional cannot export client data nor read or edit the studio's finances;
// she can only read her own income. The real RolesGuard runs; only the JWT check is stubbed.

let role: UserRole = UserRole.STAFF;
const USER_ID = '00000000-0000-4000-8000-000000000001';

const financeService = {
  myIncome: jest.fn().mockResolvedValue({ year: 2026, periods: [] }),
  listReports: jest.fn().mockResolvedValue([]),
  ensureReport: jest.fn().mockResolvedValue({}),
  updateNotes: jest.fn().mockResolvedValue({}),
  annualOverview: jest.fn().mockResolvedValue({}),
  bookingsPreview: jest.fn().mockResolvedValue({}),
  upsertEntries: jest.fn().mockResolvedValue({}),
  replaceExpenses: jest.fn().mockResolvedValue({}),
  updateConfig: jest.fn().mockResolvedValue({}),
};
const balanceService = {
  get: jest.fn().mockResolvedValue({}),
  save: jest.fn().mockResolvedValue({}),
  setOpening: jest.fn().mockResolvedValue({}),
  addMovement: jest.fn().mockResolvedValue({}),
  removeMovement: jest.fn().mockResolvedValue({}),
};
const staffService = { list: jest.fn().mockResolvedValue([]), directory: jest.fn().mockResolvedValue([]) };
const exportsService = { build: jest.fn().mockResolvedValue('a,b\n') };

// Every row has 3 values: with fewer, it.each would hand the test a `done` callback and it would hang.
const FINANCE_ADMIN_ONLY: Array<[string, string, unknown]> = [
  ['GET', '/admin/finance/reports?year=2026&month=12', undefined],
  ['GET', '/admin/finance/reports/ensure?year=2026&month=12&period=1', undefined],
  ['GET', '/admin/finance/annual?year=2026', undefined],
  ['GET', '/admin/finance/bookings-preview?year=2026&month=12&period=1', undefined],
  ['PATCH', '/admin/finance/reports/r1/notes', { notes: 'x' }],
  ['PUT', '/admin/finance/reports/r1/entries', { entries: [] }],
  ['PUT', '/admin/finance/reports/r1/expenses', { expenses: [] }],
  ['PATCH', '/admin/finance/reports/r1/config', { savingsPct: 10 }],
  ['GET', '/admin/finance/balance?year=2026&month=12', undefined],
  ['PUT', '/admin/finance/balance', { year: 2026, month: 12, items: [] }],
  ['PUT', '/admin/finance/pockets/opening', { date: '2026-12-31', balances: {} }],
  ['POST', '/admin/finance/pockets/movements', { amount: 1 }],
  ['DELETE', '/admin/finance/pockets/movements/00000000-0000-4000-8000-000000000000', undefined],
];
const EXPORT = '/admin/exports/clients?from=2026-12-01&to=2026-12-31';

describe('STAFF permissions (#33)', () => {
  let app: INestApplication;
  let base: string;

  const call = (method: string, path: string, body?: unknown) =>
    fetch(base + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [FinanceController, ExportsController, StaffController],
      providers: [
        { provide: FinanceService, useValue: financeService },
        { provide: BalanceService, useValue: balanceService },
        { provide: StaffService, useValue: staffService },
        { provide: ExportsService, useValue: exportsService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = { id: USER_ID, role };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    await app.listen(0);
    base = await app.getUrl();
  });

  afterAll(() => app.close());

  describe('as STAFF', () => {
    beforeAll(() => {
      role = UserRole.STAFF;
    });

    it.each(FINANCE_ADMIN_ONLY)('%s %s → 403', async (method, path, body) => {
      expect((await call(method, path, body)).status).toBe(403);
    });

    it('cannot export client data (403)', async () => {
      expect((await call('GET', EXPORT)).status).toBe(403);
      expect(exportsService.build).not.toHaveBeenCalled();
    });

    it('reads who can take a booking, but not the team with its emails and commissions (#42)', async () => {
      expect((await call('GET', '/admin/staff/directory')).status).toBe(200);
      expect((await call('GET', '/admin/staff')).status).toBe(403);
      expect((await call('GET', '/admin/staff/s1')).status).toBe(403);
    });

    it('reads only her own income', async () => {
      const res = await call('GET', '/admin/finance/my-income?year=2026');
      expect(res.status).toBe(200);
      expect(financeService.myIncome).toHaveBeenCalledWith(USER_ID, 2026);
    });

    it('never reaches the finance service through admin routes', () => {
      for (const [name, fn] of Object.entries(financeService)) {
        if (name !== 'myIncome') expect(fn).not.toHaveBeenCalled();
      }
      for (const fn of Object.values(balanceService)) expect(fn).not.toHaveBeenCalled();
    });
  });

  describe('as ADMIN', () => {
    beforeAll(() => {
      role = UserRole.ADMIN;
    });

    it.each(FINANCE_ADMIN_ONLY)('%s %s → allowed', async (method, path, body) => {
      expect((await call(method, path, body)).status).toBeLessThan(300);
    });

    it('can export client data', async () => {
      expect((await call('GET', EXPORT)).status).toBe(200);
    });
  });
});
