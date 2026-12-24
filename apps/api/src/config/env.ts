import { z } from 'zod';

const envSchema = z
  .object({
    DATABASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(32),
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(3001),
    NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
    /** Reverse proxies in front of the API (Caddy, the host's balancer, a tunnel). Without it, rate limits
     *  see the proxy's IP for everyone; set too high, anyone can fake their IP. */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    /** Path of the sign-in routes as the browser sees it: /api/auth when the proxy serves the API under /api. */
    REFRESH_COOKIE_PATH: z.string().startsWith('/').default('/auth'),
  })
  .superRefine((e, ctx) => {
    if (e.NODE_ENV !== 'production') return;
    const reject = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (/change-me/i.test(e.JWT_SECRET)) reject('JWT_SECRET', 'uses the example value; run: openssl rand -hex 32');
    if (/:password@/.test(e.DATABASE_URL)) reject('DATABASE_URL', 'uses the example password');
    if (!e.NEXT_PUBLIC_APP_URL.startsWith('https://')) reject('NEXT_PUBLIC_APP_URL', 'must be https in production');
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

export const env = validateEnv(process.env);
