import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ReplaceExpensesDto, ReportPeriodQueryDto, UpdateReportConfigDto, UpsertEntriesDto } from './dto/finance-report.dto';

const isValid = <T extends object>(dto: new () => T, value: object) =>
  validateSync(plainToInstance(dto, value), { whitelist: true, forbidNonWhitelisted: true }).length === 0;

const entry = { staffId: '3f2b8c1e-5d4a-4b6c-8e7f-9a0b1c2d3e4f', date: '2026-12-19', amount: 150000 };

describe('Finance amounts', () => {
  it.each([
    [entry, true],
    [{ ...entry, amount: 0 }, true],
    [{ ...entry, amount: -1 }, false],
    [{ ...entry, amount: '150000' }, false],
    [{ ...entry, amount: 1e12 }, false],
    [{ ...entry, date: '2026-13-40' }, false],
    [{ ...entry, staffId: 'x' }, false],
    [{ ...entry, extra: 1 }, false],
  ])('daily income %j -> %s', (value, expected) => {
    expect(isValid(UpsertEntriesDto, { entries: [value] })).toBe(expected);
  });

  it.each([
    [{ name: 'Arriendo', amount: 1000 }, true],
    [{ name: '', amount: 1000 }, false],
    [{ name: 'Arriendo', amount: null }, false],
  ])('expense %j -> %s', (value, expected) => {
    expect(isValid(ReplaceExpensesDto, { expenses: [value] })).toBe(expected);
  });

  it('keeps percentages between 0 and 100', () => {
    expect(isValid(UpdateReportConfigDto, { savingsPct: 10, suppliesPct: 24 })).toBe(true);
    expect(isValid(UpdateReportConfigDto, { savingsPct: 101 })).toBe(false);
  });

  it('only accepts real fortnights', () => {
    expect(isValid(ReportPeriodQueryDto, { year: '2026', month: '12', period: '2' })).toBe(true);
    expect(isValid(ReportPeriodQueryDto, { year: '2026', month: '99', period: '1' })).toBe(false);
  });
});
