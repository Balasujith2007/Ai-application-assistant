import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { buildCorsHeaders } from '@/lib/security/corsPolicy';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    !pathname.startsWith('/api/extension') &&
    !pathname.startsWith('/api/agent') &&
    !pathname.startsWith('/api/auth')
  ) {
    return NextResponse.next();
  }

  // All origin decisions live in lib/security/corsPolicy.ts so the middleware
  // and the per-route helpers can never drift apart. Untrusted origins produce
  // no Access-Control-Allow-Origin header at all (fail closed, no fallback).
  const origin = request.headers.get('origin');
  const corsHeaders = buildCorsHeaders(origin);

  if (request.method === 'OPTIONS') {
    return new NextResponse(null, { status: 204, headers: corsHeaders });
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(corsHeaders)) {
    response.headers.set(key, value);
  }
  return response;
}

export const config = {
  matcher: ['/api/extension/:path*', '/api/agent/:path*', '/api/auth/:path*'],
};
