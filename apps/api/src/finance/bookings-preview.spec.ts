import type { PrismaService } from '../prisma/prisma.service';
import { FinanceService } from './finance.service';

interface Where {
  startsAt: { gte: Date; lte: Date };
}

const serviceWith = (...startsAt: string[]) => {
  const bookings = startsAt.map((at) => ({
    staffId: 'natalia',
    priceCharged: 10_000,
    fineAmount: 0,
    startsAt: new Date(at),
  }));
  const findMany = ({ where }: { where: Where }) =>
    Promise.resolve(bookings.filter((b) => b.startsAt >= where.startsAt.gte && b.startsAt <= where.startsAt.lte));
  return new FinanceService({ booking: { findMany } } as unknown as PrismaService);
};

describe('FinanceService.bookingsPreview', () => {
  it('keeps an evening booking on its own day', async () => {
    const finance = serviceWith('2026-12-18T19:00:00-05:00');
    expect(await finance.bookingsPreview(2026, 12, 2)).toEqual({ '2026-12-18': { natalia: 10_000 } });
  });

  it('keeps an evening booking on the last day inside its fortnight and month', async () => {
    const finance = serviceWith('2026-12-15T19:30:00-05:00', '2026-12-31T20:00:00-05:00');
    expect(await finance.bookingsPreview(2026, 12, 1)).toEqual({ '2026-12-15': { natalia: 10_000 } });
    expect(await finance.bookingsPreview(2026, 12, 2)).toEqual({ '2026-12-31': { natalia: 10_000 } });
    expect(await finance.bookingsPreview(2027, 1, 1)).toEqual({});
  });
});
