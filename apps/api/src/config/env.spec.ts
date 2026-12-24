process.env.DATABASE_URL = 'postgresql://u:p@localhost:5432/x';
process.env.JWT_SECRET = 'x'.repeat(32);
import type { validateEnv as ValidateEnv } from './env';

const { validateEnv } = jest.requireActual<{ validateEnv: typeof ValidateEnv }>('./env');

const good = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://postgres:s3cret@postgres:5432/lashes_studio',
  JWT_SECRET: 'a'.repeat(64),
  NEXT_PUBLIC_APP_URL: 'https://app.example.com',
};

describe('production environment', () => {
  it('accepts real values', () => {
    expect(validateEnv(good).NODE_ENV).toBe('production');
  });

  it.each([
    ['JWT_SECRET', 'change-me-in-production-min-32-chars'],
    ['DATABASE_URL', 'postgresql://postgres:password@postgres:5432/lashes_studio'],
    ['NEXT_PUBLIC_APP_URL', 'http://app.example.com'],
  ])('refuses the example %s', (key, value) => {
    expect(() => validateEnv({ ...good, [key]: value })).toThrow(key);
  });

  it('allows the example values in development', () => {
    expect(() => validateEnv({ ...good, NODE_ENV: 'development', NEXT_PUBLIC_APP_URL: 'http://localhost:3000' })).not.toThrow();
  });
});
