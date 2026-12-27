import { NextRequest, NextResponse } from 'next/server';
import { getApiUrl, getSessionCookieName } from '@/lib/env';
import { enforceSameOrigin } from '@/lib/origin-guard';

const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

export async function POST(request: NextRequest) {
  const originError = enforceSameOrigin(request);
  if (originError) return originError;

  const cookieName = getSessionCookieName();
  const token = request.cookies.get(cookieName)?.value;
  if (!token) {
    return NextResponse.json(
      { success: false, statusCode: 401, message: 'Authentication required.' },
      { status: 401 },
    );
  }

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = (await request.json()) as { currentPassword?: string; newPassword?: string };
  } catch {
    return NextResponse.json(
      { success: false, statusCode: 400, message: 'Invalid JSON body.' },
      { status: 400 },
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${getApiUrl()}/users/me/password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        currentPassword: body.currentPassword,
        newPassword: body.newPassword,
      }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      { success: false, statusCode: 502, message: 'Unable to reach API.' },
      { status: 502 },
    );
  }

  const payload = (await upstream.json().catch(() => null)) as {
    success?: boolean;
    data?: { accessToken?: string; message?: string };
    accessToken?: string;
    message?: string | string[];
  } | null;

  if (!upstream.ok || payload?.success === false) {
    return NextResponse.json(payload ?? { success: false, message: 'Password update failed.' }, {
      status: upstream.status,
    });
  }

  const nextToken = payload?.data?.accessToken ?? payload?.accessToken;
  const response = NextResponse.json(
    { ok: true, message: payload?.data?.message ?? 'Password changed successfully.' },
    { status: 200 },
  );

  if (nextToken) {
    response.cookies.set(cookieName, nextToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: SEVEN_DAYS_SECONDS,
    });
  }

  return response;
}
