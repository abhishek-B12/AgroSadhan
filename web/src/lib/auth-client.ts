import {
  ApiError,
  apiFetch,
  parseRetryAfter,
  type ApiEnvelope,
} from './api-client';
import type { DemoOutboxMessage, SessionUser, UserRole } from './types/session';

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterBasePayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  wardId: number;
  citizenshipNumber?: string;
}

export interface RegisterFarmerPayload extends RegisterBasePayload {
  role: 'FARMER';
  citizenshipNumber: string;
}

export interface RegisterVendorPayload extends RegisterBasePayload {
  role: 'VENDOR';
  businessName: string;
  panNumber: string;
  shopAddress: string;
  vendorDescription?: string;
}

export type RegisterPayload = RegisterFarmerPayload | RegisterVendorPayload;

export interface RegisterResponse {
  message: string;
  phone: string;
  role: UserRole;
  verificationRequired: boolean;
}

export interface VerifyOtpPayload {
  phone: string;
  token: string;
}

export interface VerifyOtpResponse {
  message: string;
}

export interface RequestOtpPayload {
  phone: string;
  type: 'PHONE_VERIFICATION' | 'PASSWORD_RESET';
}

export interface RequestOtpResponse {
  message: string;
  phone: string;
}

export interface ResetPasswordPayload {
  phone: string;
  token: string;
  newPassword: string;
}

export interface ResetPasswordResponse {
  message: string;
}

export interface RegisterOfficerPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  officerPost: string;
  wardId: number;
  inviteCode: string;
}

export interface RegisterOfficerResponse {
  message: string;
  phone: string;
  role: 'OFFICER';
  verificationRequired?: boolean;
}

export interface MunicipalityOption {
  id: number;
  name: string;
  code: string;
  districtName: string;
  provinceName: string;
}

export interface WardOption {
  id: number;
  wardNumber: number;
}

async function parseSessionError(response: Response): Promise<never> {
  const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
  const payload = (await response
    .json()
    .catch(() => null)) as ApiEnvelope<unknown> | null;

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

export async function loginWithSession(
  input: LoginPayload,
): Promise<SessionUser> {
  let response: Response;
  try {
    response = await fetch('/api/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'same-origin',
      body: JSON.stringify(input),
    });
  } catch {
    throw new ApiError(503, 'Unable to reach AgroSadhan API.');
  }

  if (!response.ok) {
    return parseSessionError(response);
  }

  const user = (await response.json()) as SessionUser & { success?: boolean };
  if (user && user.success === false) {
    return parseSessionError(response);
  }
  return user;
}

export async function logoutSession(): Promise<void> {
  let response: Response;
  try {
    response = await fetch('/api/session', {
      method: 'DELETE',
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(503, 'Unable to reach AgroSadhan API.');
  }

  if (!response.ok) {
    return parseSessionError(response);
  }
}

export async function registerUser(
  input: RegisterPayload,
): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function verifyPhoneOtp(
  input: VerifyOtpPayload,
): Promise<VerifyOtpResponse> {
  return apiFetch<VerifyOtpResponse>('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function requestOtpCode(
  input: RequestOtpPayload,
): Promise<RequestOtpResponse> {
  return apiFetch<RequestOtpResponse>('/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function resetPasswordWithOtp(
  input: ResetPasswordPayload,
): Promise<ResetPasswordResponse> {
  return apiFetch<ResetPasswordResponse>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function registerOfficerWithInvite(
  input: RegisterOfficerPayload,
): Promise<RegisterOfficerResponse> {
  return apiFetch<RegisterOfficerResponse>('/officers/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchMunicipalities(): Promise<MunicipalityOption[]> {
  return apiFetch<MunicipalityOption[]>('/geo/municipalities');
}

export async function fetchWardsByMunicipality(
  municipalityId: number,
): Promise<WardOption[]> {
  return apiFetch<WardOption[]>(`/geo/municipalities/${municipalityId}/wards`);
}

export interface DemoOutboxQueryResult {
  demoOff: boolean;
  messages: DemoOutboxMessage[];
  errorMsg: string | null;
}

export async function queryDemoOutbox(
  digits: string,
  invalidMsg: string,
  offlineMsg: string,
): Promise<DemoOutboxQueryResult> {
  try {
    const res = await fetch(
      `/api/proxy/demo/outbox?phone=${encodeURIComponent(digits)}`,
      { credentials: 'same-origin', cache: 'no-store' },
    );
    if (res.status === 404) {
      return { demoOff: true, messages: [], errorMsg: null };
    }
    const json = (await res.json().catch(() => null)) as {
      success?: boolean;
      data?: DemoOutboxMessage[];
      message?: string;
    } | null;
    if (!res.ok || json?.success === false) {
      return {
        demoOff: false,
        messages: [],
        errorMsg: json?.message || invalidMsg,
      };
    }
    const list = Array.isArray(json?.data) ? json.data : [];
    const sorted = [...list].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return { demoOff: false, messages: sorted, errorMsg: null };
  } catch {
    return { demoOff: false, messages: [], errorMsg: offlineMsg };
  }
}
