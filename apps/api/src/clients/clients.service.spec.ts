import { PrismaService } from '../prisma/prisma.service';
import { ClientsService, inactiveFilter } from './clients.service';

describe('clients without a booking in 3 years (#37)', () => {
  it('looks 3 years back from now', () => {
    const limit = new Date('2024-01-15T12:00:00Z');
    expect(inactiveFilter(new Date('2027-01-15T12:00:00Z'))).toEqual({
      createdAt: { lt: limit },
      bookings: { none: { startsAt: { gte: limit } } },
    });
  });

  it('filters only when asked, and never lists erased clients', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = { user: { findMany, count: jest.fn().mockResolvedValue(0) } };
    const service = new ClientsService(prisma as unknown as PrismaService);

    await service.list({ page: 1, limit: 20 });
    expect(findMany.mock.calls[0][0].where).toEqual({ role: 'CLIENT', anonymizedAt: null });

    await service.list({ page: 1, limit: 20, inactive: 'true', search: 'ana' });
    expect(findMany.mock.calls[1][0].where).toMatchObject({
      anonymizedAt: null,
      createdAt: expect.anything(),
      bookings: expect.anything(),
      OR: expect.anything(),
    });
  });
});
