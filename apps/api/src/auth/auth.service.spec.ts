import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@studio/types';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

const HOUR = 3_600_000;
const passwordHash = bcrypt.hashSync('correct horse battery', 4);

const setup = (user: { role: UserRole; staff: { isActive: boolean } | null }, token: Record<string, unknown> = {}) => {
  const prisma = {
    user: { findUnique: jest.fn().mockResolvedValue({ id: 'u1', email: 'a@b.co', passwordHash, ...user }) },
    refreshToken: {
      findUnique: jest.fn().mockResolvedValue({
        id: 't1',
        userId: 'u1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + HOUR),
        ...token,
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
  };
  const jwt = new JwtService({ secret: 'x'.repeat(32) });
  return { prisma, auth: new AuthService(prisma as unknown as PrismaService, jwt) };
};
const active = { role: UserRole.STAFF, staff: { isActive: true } };
const inactive = { role: UserRole.STAFF, staff: { isActive: false } };
const credentials = { email: 'a@b.co', password: 'correct horse battery' };

describe('AuthService', () => {
  it('signs in an active professional without returning the hash', async () => {
    const res = await setup(active).auth.login(credentials);
    expect(res.accessToken).toBeTruthy();
    expect(JSON.stringify(res)).not.toContain(passwordHash);
  });

  it('an inactive professional cannot sign in, refresh or use an open session', async () => {
    const { auth } = setup(inactive);
    await expect(auth.login(credentials)).rejects.toThrow('Correo o contraseña incorrectos');
    await expect(auth.refresh('raw')).rejects.toThrow('Invalid refresh token');
    await expect(auth.validateUser('u1')).rejects.toThrow();
  });

  it('an admin whose agenda profile is inactive keeps access', async () => {
    const { auth } = setup({ role: UserRole.ADMIN, staff: { isActive: false } });
    await expect(auth.login(credentials)).resolves.toBeTruthy();
  });

  it('reusing an old revoked token closes every session of that user', async () => {
    const { auth, prisma } = setup(active, { revokedAt: new Date(Date.now() - HOUR) });
    await expect(auth.refresh('raw')).rejects.toThrow('Invalid refresh token');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1', revokedAt: null } }),
    );
  });

  it('two tabs refreshing at once do not close the sessions', async () => {
    const { auth, prisma } = setup(active, { revokedAt: new Date() });
    await expect(auth.refresh('raw')).rejects.toThrow('Invalid refresh token');
    expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
  });
});
