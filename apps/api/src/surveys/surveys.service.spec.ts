import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SurveysService } from './surveys.service';

jest.mock('../config/env', () => ({ env: { NEXT_PUBLIC_APP_URL: 'https://app.test' } }));

const booking = {
  id: 'b1',
  clientId: 'c1',
  staffId: 's1',
  status: 'COMPLETED',
  startsAt: new Date(),
  service: { name: 'Classic Refill' },
};

describe('promotions authorisation in the survey (#21)', () => {
  const create = jest.fn();
  const updateMany = jest.fn();
  const tx = { review: { create }, user: { updateMany } };
  const prisma = {
    booking: { findUnique: jest.fn().mockResolvedValue(booking) },
    $transaction: (run: (t: typeof tx) => Promise<unknown>) => run(tx),
  };
  const service = new SurveysService(prisma as unknown as PrismaService);

  beforeEach(() => {
    create.mockReset().mockResolvedValue({});
    updateMany.mockReset().mockResolvedValue({ count: 1 });
  });

  it('stores when and how she authorised, without replacing an earlier authorisation', async () => {
    await service.submit('t', { rating: 5, consent: true, promotions: true });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'c1', promotionsConsent: false, anonymizedAt: null },
      data: {
        promotionsConsent: true,
        promotionsConsentAt: expect.any(Date),
        promotionsConsentSource: 'ENCUESTA',
        promotionsRevokedAt: null,
      },
    });
  });

  it.each([undefined, false])('changes nothing about promotions when the box is %s', async (promotions) => {
    await service.submit('t', { rating: 5, consent: true, promotions });
    expect(create).toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('grants nothing with a second answer to the same survey', async () => {
    create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('x', { code: 'P2002', clientVersion: '5' }));
    await expect(service.submit('t', { rating: 5, consent: true, promotions: true })).rejects.toThrow('ya fue respondida');
    expect(updateMany).not.toHaveBeenCalled();
  });
});
