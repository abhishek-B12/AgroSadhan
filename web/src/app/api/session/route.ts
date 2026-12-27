import { NextRequest, NextResponse } from 'next/server';
import { getForwardedAddress } from '@/lib/client-address';
import { getApiUrl, getSessionCookieName } from '@/lib/env';
import { enforceSameOrigin } from '@/lib/origin-guard';
import type { SessionUser } from '@/lib/types/session';

interface LoginApiResponse {
  success?: boolean;
  statusCode?: number;
  data?: {
    accessToken?: string;
    user?: SessionUser;
  };
  accessToken?: string;
  user?: SessionUser;
  message?: string | string[];
  error?: string;
  errors?: Record<string, string[]>;
}

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

export async function POST(request: NextRequest) {
  const originError = enforceSameOrigin(request);
  if (originError) {
    return originError;
  }

  let body: { identifier?: string; password?: string };
  try {
    body = (await request.json()) as { identifier?: string; password?: string };
  } catch {
    return NextResponse.json(
      {
        success: false,
        statusCode: 400,
        error: 'Bad Request',
        message: 'Invalid JSON request body',
      },
      { status: 400 },
    );
  }

  const headers = new Headers({
    'Content-Type': 'application/json',
    Accept: 'application/json',
  });
  const clientAddress = getForwardedAddress(request.headers);
  if (clientAddress) {
    headers.set('X-Forwarded-For', clientAddress);
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${getApiUrl()}/auth/login`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        identifier: body?.identifier,
        password: body?.password,
      }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        statusCode: 502,
        error: 'Bad Gateway',
        message: 'Unable to connect to authentication service',
      },
      { status: 502 },
    );
  }

  const payload = (await upstream
    .json()
    .catch(() => null)) as LoginApiResponse | null;
  if (!upstream.ok || payload?.success === false) {
    const responseHeaders = new Headers();
    const retryAfter = upstream.headers.get('retry-after');
    if (retryAfter) {
      responseHeaders.set('Retry-After', retryAfter);
    }

    return NextResponse.json(
      payload || {
        success: false,
        statusCode: upstream.status,
        error: upstream.statusText,
        message: 'Authentication failed',
      },
      { status: upstream.status, headers: responseHeaders },
    );
  }

  const accessToken = payload?.data?.accessToken ?? payload?.accessToken;
  const user = payload?.data?.user ?? payload?.user;

  if (!accessToken || !user) {
    return NextResponse.json(
      {
        success: false,
        statusCode: 502,
        error: 'Bad Gateway',
        message: 'Malformed login response from upstream API',
      },
      { status: 502 },
    );
  }

  const response = NextResponse.json(user, { status: 200 });
  response.cookies.set(getSessionCookieName(), accessToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SEVEN_DAYS_SECONDS,
  });

  return response;
}

export async function DELETE(request: NextRequest) {
  const originError = enforceSameOrigin(request);
  if (originError) {
    return originError;
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(getSessionCookieName(), '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
