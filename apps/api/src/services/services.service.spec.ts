import { Prisma } from '@studio/db';
import type { PrismaService } from '../prisma/prisma.service';
import { ServicesService } from './services.service';

const service = (name: string, price: number, retouchPrice: number | null = null) => ({
  name,
  description: null,
  durationMinutes: 120,
  price: new Prisma.Decimal(price),
  retouchPrice: retouchPrice === null ? null : new Prisma.Decimal(retouchPrice),
  retouchIntervalDays: retouchPrice === null ? null : 15,
});

describe('ServicesService.listForWeb', () => {
  it('asks only for active services shown on the web, and drops empty sections', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { slug: 'fibras-tecnologicas', name: 'FIBRAS', services: [service('Volumen Griego 3D', 90000, 50000)] },
      { slug: 'cejas', name: 'CEJAS', services: [] },
    ]);
    const prisma = { serviceCategory: { findMany } } as unknown as PrismaService;
    const result = await new ServicesService(prisma).listForWeb();

    expect(findMany.mock.calls[0][0].select.services.where).toEqual({ isActive: true, showOnWeb: true });
    expect(result).toEqual([
      {
        slug: 'fibras-tecnologicas',
        name: 'FIBRAS',
        services: [
          {
            name: 'Volumen Griego 3D',
            description: null,
            durationMinutes: 120,
            price: 90000,
            retouchPrice: 50000,
            retouchIntervalDays: 15,
          },
        ],
      },
    ]);
  });
});
