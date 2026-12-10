import { NextRequest, NextResponse } from 'next/server';

// /encuesta: the client satisfaction survey, opened from a link without logging in
const PUBLIC_PREFIX_PATHS = ['/login', '/encuesta'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PREFIX_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const loggedIn = request.cookies.get('logged_in')?.value;
  const refreshToken = request.cookies.get('refresh_token')?.value;
  if (!loggedIn && !refreshToken) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('from', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|brand|api).*)'],
};
