import { apiFetch } from './api-client';
import { normalizeClaim, normalizeDocument } from './farmer-normalizers';
import { toNumber } from './numbers';
import type {
  ApplySubsidyPayload,
  ApplySubsidyResult,
  FarmerClaim,
  InAppNotification,
  NotificationsPageResult,
  SetWardResponse,
  UpdateProfilePayload,
  UpdatedProfileResponse,
  UserDocument,
  UserDocumentType,
} from './types/farmer';

export const NOTIFICATIONS_UPDATED_EVENT = 'ag:notifications-updated';

export interface NotificationsUpdatedDetail {
  unreadCount?: number;
  delta?: number;
}

export function dispatchNotificationsUpdated(
  detailOrCount?: number | NotificationsUpdatedDetail,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  const detail: NotificationsUpdatedDetail =
    typeof detailOrCount === 'number'
      ? { unreadCount: detailOrCount }
      : (detailOrCount ?? {});
  window.dispatchEvent(
    new CustomEvent<NotificationsUpdatedDetail>(NOTIFICATIONS_UPDATED_EVENT, {
      detail,
    }),
  );
}

export function documentFileProxyUrl(docId: number): string {
  return `/api/proxy/users/documents/${docId}/file`;
}

export async function getMyDocumentsClient(): Promise<UserDocument[]> {
  const list = await apiFetch<UserDocument[]>('/users/me/documents', {
    cache: 'no-store',
  });
  return (list ?? []).map(normalizeDocument);
}

export async function uploadDocument(
  type: UserDocumentType,
  file: File,
): Promise<UserDocument> {
  const formData = new FormData();
  formData.set('type', type);
  formData.set('file', file);

  const created = await apiFetch<UserDocument>('/users/me/documents', {
    method: 'POST',
    body: formData,
    cache: 'no-store',
  });
  return normalizeDocument(created);
}

export async function deleteDocument(
  docId: number,
): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/users/me/documents/${docId}`, {
    method: 'DELETE',
    cache: 'no-store',
  });
}

export async function createApplication(
  payload: ApplySubsidyPayload,
): Promise<ApplySubsidyResult> {
  const res = await apiFetch<ApplySubsidyResult>('/subsidies/applications', {
    method: 'POST',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
  return {
    ...res,
    application: normalizeClaim(res.application as FarmerClaim),
    remainingSchemeQuota: toNumber(res.remainingSchemeQuota),
  };
}

export async function updateProfile(
  payload: UpdateProfilePayload,
): Promise<UpdatedProfileResponse> {
  return apiFetch<UpdatedProfileResponse>('/users/me', {
    method: 'PUT',
    body: JSON.stringify(payload),
    cache: 'no-store',
  });
}

export async function setWard(wardId: number): Promise<SetWardResponse> {
  return apiFetch<SetWardResponse>('/users/me/ward', {
    method: 'PATCH',
    body: JSON.stringify({ wardId }),
    cache: 'no-store',
  });
}

export async function getUnreadNotificationCountClient(): Promise<number> {
  const raw = await apiFetch<{ unreadCount: number }>(
    '/notifications/unread-count',
    { cache: 'no-store' },
  );
  return toNumber(raw?.unreadCount);
}

export async function getMyNotificationsClient(
  page = 1,
  limit = 12,
): Promise<NotificationsPageResult> {
  const raw = await apiFetch<NotificationsPageResult>(
    `/notifications/mine?page=${page}&limit=${limit}`,
    { cache: 'no-store' },
  );
  return {
    items: raw.items ?? [],
    pagination: {
      total: toNumber(raw.pagination?.total),
      page: toNumber(raw.pagination?.page, page),
      limit: toNumber(raw.pagination?.limit, limit),
      totalPages: toNumber(raw.pagination?.totalPages),
    },
  };
}

export async function markNotificationRead(
  id: number,
): Promise<InAppNotification> {
  return apiFetch<InAppNotification>(`/notifications/${id}/read`, {
    method: 'PATCH',
    cache: 'no-store',
  });
}

export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  return apiFetch<{ updated: number }>('/notifications/read-all', {
    method: 'PATCH',
    cache: 'no-store',
  });
}
