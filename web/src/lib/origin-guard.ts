import { NextRequest, NextResponse } from 'next/server';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseHttpOrigin(raw: string | null): URL | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'null') {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getAllowedOriginsFromEnv(): Set<string> {
  const allowed = new Set<string>();
  const raw = process.env.ALLOWED_ORIGINS ?? '';
  for (const entry of raw.split(',')) {
    const parsed = parseHttpOrigin(entry);
    if (parsed) {
      allowed.add(parsed.origin.toLowerCase());
    }
  }
  return allowed;
}

function resolveRequestHost(request: NextRequest): string | null {
  const hostHeader = request.headers.get('host')?.trim();
  if (hostHeader) {
    return hostHeader.toLowerCase();
  }
  try {
    return new URL(request.url).host.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Validates Origin (falling back to Referer) on mutating BFF requests against the
 * current request host or ALLOWED_ORIGINS. Returns a 403 NextResponse on failure.
 */
export function enforceSameOrigin(request: NextRequest): NextResponse | null {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    return null;
  }

  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');

  let candidateUrl: URL | null = null;
  if (originHeader !== null) {
    candidateUrl = parseHttpOrigin(originHeader);
    if (!candidateUrl) {
      return forbiddenResponse('Cross-site request origin is not allowed');
    }
  } else if (refererHeader !== null) {
    candidateUrl = parseHttpOrigin(refererHeader);
    if (!candidateUrl) {
      return forbiddenResponse('Cross-site request referer is not allowed');
    }
  } else {
    if (process.env.NODE_ENV !== 'production') {
      return null;
    }
    return forbiddenResponse('Origin or Referer header is required');
  }

  const requestHost = resolveRequestHost(request);
  if (requestHost && candidateUrl.host.toLowerCase() === requestHost) {
    return null;
  }

  const allowedOrigins = getAllowedOriginsFromEnv();
  if (allowedOrigins.has(candidateUrl.origin.toLowerCase())) {
    return null;
  }

  return forbiddenResponse('Cross-site request origin is not allowed');
}

function forbiddenResponse(message: string): NextResponse {
  return NextResponse.json(
    {
      success: false,
      statusCode: 403,
      error: 'Forbidden',
      message,
    },
    { status: 403 },
  );
}
