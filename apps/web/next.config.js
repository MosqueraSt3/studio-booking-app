const path = require('node:path');

// The Content-Security-Policy is in middleware.ts: it needs a new nonce for every page.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // Survey links carry a secret token in the path: never send it to other sites
  { key: 'Referrer-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  // Internal tool: keep it out of search engines
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@studio/ui', '@studio/types', '@studio/schemas'],
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),
  poweredByHeader: false,
  // Pages are empty shells that load their data from the API, so the browser can reuse them for 5 minutes
  experimental: { staleTimes: { dynamic: 300 } },
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
};

module.exports = nextConfig;
