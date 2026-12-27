import { cookies } from 'next/headers';
import { ApiError, apiFetch } from './api-client';
import { getSessionCookieName } from './env';
import {
  normalizeClaim,
  normalizeDocument,
  normalizeVoucher,
} from './farmer-normalizers';
import { toNumber } from './numbers';
import type {
  ClaimVoucher,
  FarmerClaim,
  NotificationsPageResult,
  UserDocument,
  VoucherLookupResult,
} from './types/farmer';
import type { SessionUser } from './types/session';

export type {
  ApplySubsidyPayload,
  ApplySubsidyResult,
  ClaimReadinessResult,
  ClaimStatus,
  ClaimVoucher,
  FarmerClaim,
  FarmerClaimScheme,
  FarmerDocumentType,
  InAppNotification,
  NotificationsPageResult,
  NotificationsPagination,
  ReadinessCheckItem,
  ReadinessRuleId,
  SetWardResponse,
  UpdateProfilePayload,
  UpdatedProfileResponse,
  UserDocument,
  UserDocumentType,
  VoucherLookupResult,
} from './types/farmer';

if (typeof window !== 'undefined') {
  throw new Error('src/lib/farmer.ts is server-side only.');
}

async function getServerSessionToken(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore.get(getSessionCookieName())?.value ?? '';
}

function isValidPositiveInt(id: number): boolean {
  return Number.isInteger(id) && id > 0;
}

export async function getProfile(): Promise<SessionUser> {
  const token = await getServerSessionToken();
  return apiFetch<SessionUser>('/users/me', { token, cache: 'no-store' });
}

export async function getMyDocuments(): Promise<UserDocument[]> {
  const token = await getServerSessionToken();
  const list = await apiFetch<UserDocument[]>('/users/me/documents', {
    token,
    cache: 'no-store',
  });
  return (list ?? []).map(normalizeDocument);
}

export async function getMyClaims(): Promise<FarmerClaim[]> {
  const token = await getServerSessionToken();
  const list = await apiFetch<FarmerClaim[]>('/subsidies/applications/my', {
    token,
    cache: 'no-store',
  });
  return (list ?? []).map(normalizeClaim);
}

export async function getClaimVoucher(
  claimId: number,
): Promise<VoucherLookupResult> {
  if (!isValidPositiveInt(claimId)) {
    return { kind: 'not_found' };
  }

  const token = await getServerSessionToken();
  try {
    const raw = await apiFetch<ClaimVoucher>(
      `/subsidies/applications/${claimId}/voucher`,
      { token, cache: 'no-store' },
    );
    return { kind: 'ok', voucher: normalizeVoucher(raw) };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) {
        return { kind: 'not_found' };
      }
      if (error.status === 400) {
        return { kind: 'not_approved', message: error.message };
      }
      if (error.status === 403) {
        return { kind: 'forbidden', message: error.message };
      }
    }
    throw error;
  }
}

export async function getMyNotifications(
  page = 1,
  limit = 12,
): Promise<NotificationsPageResult> {
  const token = await getServerSessionToken();
  const safePage = isValidPositiveInt(page) ? page : 1;
  const safeLimit = isValidPositiveInt(limit) ? limit : 12;

  const raw = await apiFetch<NotificationsPageResult>(
    `/notifications/mine?page=${safePage}&limit=${safeLimit}`,
    { token, cache: 'no-store' },
  );

  return {
    items: raw.items ?? [],
    pagination: {
      total: toNumber(raw.pagination?.total),
      page: toNumber(raw.pagination?.page, safePage),
      limit: toNumber(raw.pagination?.limit, safeLimit),
      totalPages: toNumber(raw.pagination?.totalPages),
    },
  };
}

export async function getUnreadNotificationCount(): Promise<number> {
  const token = await getServerSessionToken();
  if (!token) {
    return 0;
  }
  const raw = await apiFetch<{ unreadCount: number }>(
    '/notifications/unread-count',
    { token, cache: 'no-store' },
  );
  return toNumber(raw?.unreadCount);
}
