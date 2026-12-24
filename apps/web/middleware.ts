import { NextRequest, NextResponse } from 'next/server';

// /encuesta: the client satisfaction survey, opened from a link without logging in
const PUBLIC_PREFIX_PATHS = ['/login', '/encuesta'];

const API_ORIGIN = new URL(process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001').origin;
const isDev = process.env.NODE_ENV === 'development';

const contentSecurityPolicy = (nonce: string) =>
  [
    "default-src 'self'",
    // Next.js puts this nonce on its own scripts; the dev server also needs eval
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${API_ORIGIN}${isDev ? ' ws:' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

/** Serves the page with its CSP. Next.js reads the nonce from the request header. */
const renderPage = (request: NextRequest) => {
  const csp = contentSecurityPolicy(btoa(crypto.randomUUID()));
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PREFIX_PATHS.some((p) => pathname.startsWith(p))) {
    return renderPage(request);
  }

  const loggedIn = request.cookies.get('logged_in')?.value;
  const refreshToken = request.cookies.get('refresh_token')?.value;
  if (!loggedIn && !refreshToken) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return renderPage(request);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|manifest.webmanifest|robots.txt|brand|api).*)'],
};
