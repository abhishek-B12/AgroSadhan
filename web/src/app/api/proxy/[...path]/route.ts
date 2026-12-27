import { revalidatePath, revalidateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getForwardedAddress } from '@/lib/client-address';
import { getApiUrl, getSessionCookieName } from '@/lib/env';
import { enforceSameOrigin } from '@/lib/origin-guard';
import { planProxyRevalidation } from '@/lib/proxy-revalidation';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

const ALLOWED_REQUEST_HEADERS = ['content-type', 'accept', 'accept-language'];
const ALLOWED_RESPONSE_HEADERS = [
  'content-type',
  'content-disposition',
  'cache-control',
  'x-content-type-options',
  'retry-after',
  'x-agrosadhan-demo',
];

const DOC_FILE_PATH_REGEX = /^users\/documents\/\d+\/file$/;
const PRODUCT_IMAGE_PATH_REGEX =
  /^products\/images\/[a-f0-9]{32}\.(?:jpg|png|webp)$/;

function hasUnsafePath(rawPathname: string, segments: string[]): boolean {
  if (
    rawPathname.includes('..') ||
    rawPathname.includes('\\') ||
    /%2e%2e/i.test(rawPathname) ||
    /%5c/i.test(rawPathname)
  ) {
    return true;
  }

  let decoded = rawPathname;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return true;
  }
  if (decoded.includes('..') || decoded.includes('\\')) {
    return true;
  }

  return segments.some((segment) => {
    if (!segment || segment === '.' || segment === '..') {
      return true;
    }
    return segment.includes('..') || segment.includes('\\');
  });
}

async function handleProxy(request: NextRequest, context: RouteContext) {
  const originError = enforceSameOrigin(request);
  if (originError) {
    return originError;
  }

  const { path: segments } = await context.params;
  const rawPathname = new URL(request.url).pathname;

  if (
    !Array.isArray(segments) ||
    segments.length === 0 ||
    hasUnsafePath(rawPathname, segments)
  ) {
    return NextResponse.json(
      {
        success: false,
        statusCode: 400,
        error: 'Bad Request',
        message: 'Invalid proxy path',
      },
      { status: 400 },
    );
  }

  const targetPath = segments.map((part) => encodeURIComponent(part)).join('/');
  const targetUrl = `${getApiUrl()}/${targetPath}${request.nextUrl.search}`;

  const forwardHeaders = new Headers();
  for (const headerName of ALLOWED_REQUEST_HEADERS) {
    const value = request.headers.get(headerName);
    if (value) {
      forwardHeaders.set(headerName, value);
    }
  }

  const clientAddress = getForwardedAddress(request.headers);
  if (clientAddress) {
    forwardHeaders.set('X-Forwarded-For', clientAddress);
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(getSessionCookieName())?.value;
  if (token) {
    forwardHeaders.set('Authorization', `Bearer ${token}`);
  }

  const canHaveBody = request.method !== 'GET' && request.method !== 'HEAD';
  const fetchInit: RequestInit & { duplex?: 'half' } = {
    method: request.method,
    headers: forwardHeaders,
    cache: 'no-store',
  };

  if (canHaveBody && request.body) {
    fetchInit.body = request.body;
    fetchInit.duplex = 'half';
  }

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, fetchInit);
  } catch {
    return NextResponse.json(
      {
        success: false,
        statusCode: 502,
        error: 'Bad Gateway',
        message: 'Upstream API unavailable',
      },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  for (const headerName of ALLOWED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(headerName);
    if (value !== null) {
      responseHeaders.set(headerName, value);
    }
  }

  const isDocFile = DOC_FILE_PATH_REGEX.test(targetPath);
  const isProductImage = PRODUCT_IMAGE_PATH_REGEX.test(targetPath);

  if (isDocFile || isProductImage) {
    responseHeaders.set('X-Content-Type-Options', 'nosniff');
  }
  if (isDocFile) {
    responseHeaders.set(
      'Content-Security-Policy',
      "default-src 'none'; sandbox",
    );
    responseHeaders.set('Cache-Control', 'private, no-store');
  }

  const revalidationPlan = planProxyRevalidation({
    method: request.method,
    targetPath,
    hasSessionCookie: Boolean(token),
    upstreamOk: upstream.ok,
  });

  if (revalidationPlan) {
    for (const tag of revalidationPlan.tags) {
      revalidateTag(tag, { expire: 0 });
    }
    for (const pathPattern of revalidationPlan.paths) {
      revalidatePath(pathPattern, 'page');
    }
    if (process.env.NODE_ENV !== 'production') {
      responseHeaders.set('X-AgroSadhan-Revalidated', revalidationPlan.scope);
    }
  }

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return handleProxy(request, context);
}
