import { normalizeDigits } from './formatters';

const PENDING_PHONE_KEY = 'ag_auth_phone';
const PENDING_NOTICE_KEY = 'ag_auth_notice';
const PENDING_STORAGE_EVENT = 'ag-auth-storage-change';

export type PendingAuthNotice = 'registered' | 'password_reset';

export function subscribePendingAuthStorage(onChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  window.addEventListener(PENDING_STORAGE_EVENT, onChange);
  return () => window.removeEventListener(PENDING_STORAGE_EVENT, onChange);
}

export function savePendingAuthPhone(
  phone: string,
  notice?: PendingAuthNotice,
): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const cleanPhone = normalizeDigits(phone.trim());
    if (cleanPhone) {
      window.sessionStorage.setItem(PENDING_PHONE_KEY, cleanPhone);
    }
    if (notice) {
      window.sessionStorage.setItem(PENDING_NOTICE_KEY, notice);
    } else {
      window.sessionStorage.removeItem(PENDING_NOTICE_KEY);
    }
    window.dispatchEvent(new Event(PENDING_STORAGE_EVENT));
  } catch {
    // Ignore storage failures in restricted browser modes
  }
}

export function readPendingAuthPhone(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  try {
    return window.sessionStorage.getItem(PENDING_PHONE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function readPendingAuthNotice(): PendingAuthNotice | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const value = window.sessionStorage.getItem(PENDING_NOTICE_KEY);
    return value === 'registered' || value === 'password_reset' ? value : null;
  } catch {
    return null;
  }
}

export function clearPendingAuthStorage(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.sessionStorage.removeItem(PENDING_PHONE_KEY);
    window.sessionStorage.removeItem(PENDING_NOTICE_KEY);
    window.dispatchEvent(new Event(PENDING_STORAGE_EVENT));
  } catch {
    // Ignore storage failures
  }
}
