import type { BadgeVariant } from '@/components/ui/badge';
import type { ClaimStatus } from '@/lib/types/farmer';
import type { VerificationStatus } from '@/lib/types/session';

export function verificationStatusVariant(
  status: VerificationStatus,
): BadgeVariant {
  switch (status) {
    case 'VERIFIED':
      return 'success';
    case 'REJECTED':
      return 'danger';
    case 'PENDING_VERIFICATION':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function verificationStatusKey(status: VerificationStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'statusVerified';
    case 'REJECTED':
      return 'statusRejected';
    case 'PENDING_VERIFICATION':
      return 'statusPending';
    default:
      return 'statusUnverified';
  }
}

export function claimStatusVariant(status: ClaimStatus): BadgeVariant {
  switch (status) {
    case 'APPROVED':
      return 'success';
    case 'REJECTED':
      return 'danger';
    default:
      return 'warning';
  }
}

export function claimStatusKey(status: ClaimStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'claimApproved';
    case 'REJECTED':
      return 'claimRejected';
    default:
      return 'claimPending';
  }
}
