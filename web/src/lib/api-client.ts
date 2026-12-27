import { getApiUrl } from './env';

export interface ApiEnvelope<T> {
  success: boolean;
  statusCode: number;
  data?: T;
  message?: string | string[];
  error?: string;
  errors?: Record<string, string[]>;
  timestamp?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly error?: string;
  readonly fieldErrors?: Record<string, string[]>;
  readonly retryAfter?: number;

  constructor(
    status: number,
    message: string,
    fieldErrors?: Record<string, string[]>,
    error?: string,
    retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.error = error;
    this.retryAfter = retryAfter;
  }
}

export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number.parseInt(trimmed, 10);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
  }
  const targetMs = Date.parse(trimmed);
  if (Number.isNaN(targetMs)) {
    return undefined;
  }
  return Math.max(1, Math.ceil((targetMs - Date.now()) / 1000));
}

export interface ApiFetchOptions extends RequestInit {
  token?: string;
  next?: {
    revalidate?: number | false;
    tags?: string[];
  };
}

function normalizePath(path: string): string {
  const clean = path.trim();
  return clean.startsWith('/') ? clean : `/${clean}`;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const { token, headers: rawHeaders, ...init } = options;
  const normalizedPath = normalizePath(path);
  const isServer = typeof window === 'undefined';

  const baseUrl = isServer ? getApiUrl() : '/api/proxy';
  const url = `${baseUrl}${normalizedPath}`;

  const headers = new Headers(rawHeaders);
  if (
    init.body !== undefined &&
    !(init.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (isServer && token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers,
      credentials: isServer ? undefined : 'same-origin',
    });
  } catch {
    throw new ApiError(503, 'Unable to reach AgroSadhan API.');
  }

  const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new ApiError(
        response.status,
        text || response.statusText || 'Request failed',
        undefined,
        undefined,
        retryAfter,
      );
    }
    return undefined as T;
  }

  const payload = (await response.json()) as ApiEnvelope<T>;

  if (!response.ok || payload?.success === false) {
    const rawMessage = payload?.message;
    const message = Array.isArray(rawMessage)
      ? rawMessage.join(', ')
      : rawMessage || payload?.error || response.statusText || 'Request failed';

    throw new ApiError(
      payload?.statusCode || response.status,
      message,
      payload?.errors,
      payload?.error,
      retryAfter,
    );
  }

  if (payload && typeof payload === 'object' && 'data' in payload) {
    return payload.data as T;
  }

  return payload as unknown as T;
}
