import type { OfficerPagination } from './officer';
import type { UserRole, VerificationStatus } from './session';

export type AdminUserSource =
  | 'self'
  | 'officer'
  | 'pending_verification'
  | 'claim'
  | 'product_owner';

export interface AdminUserSummary {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserRole | null;
  isVerified: boolean | null;
  verificationStatus: VerificationStatus | null;
  municipalityId: number | null;
  municipalityName: string | null;
  wardId: number | null;
  wardNumber: number | null;
  officerPost: string | null;
  createdAt: string | null;
  sources: AdminUserSource[];
  canEditWard: boolean;
  canRevoke: boolean;
}

export interface AdminOverviewStats {
  officersCount: number;
  discoveredFarmers: number;
  discoveredVendors: number;
  discoveredAdmins: number;
  pendingVerifications: number;
  activeSchemes: number;
  totalProducts: number;
  flaggedProducts: number;
}

export interface AdminOfficerItem {
  id: number;
  name: string;
  email: string;
  phone: string;
  officerPost: string | null;
  wardNumber: number | null;
  municipality: string | null;
  createdAt: string;
}

export type OfficerInviteStatus = 'pending' | 'used' | 'expired';

export interface AdminOfficerInvite {
  id: number;
  email: string;
  municipality: string;
  officerPost: string;
  status: OfficerInviteStatus;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

export interface CreateOfficerInvitePayload {
  email: string;
  municipalityId: number;
  officerPost: string;
}

export interface CreateOfficerInviteResult {
  id: number;
  email: string;
  municipality: string;
  expiresAt: string;
  inviteCode: string;
}

export interface RevokeOfficerInviteResult {
  message: string;
  id: number;
  expiresAt: string;
}

export interface AdminVendorSummary {
  userId: number;
  vendorProfileId: number | null;
  businessName: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerPhone: string | null;
  panNumber: string | null;
  shopAddress: string | null;
  municipalityName: string | null;
  wardNumber: number | null;
  verificationStatus: VerificationStatus | 'UNKNOWN';
  productCount: number;
  flaggedCount: number;
}

export interface AdminModerationProduct {
  id: number;
  title: string;
  description: string;
  price: number;
  discountPercent: number;
  stockQuantity: number;
  imageUrl: string | null;
  isFlagged: boolean;
  flagReason: string | null;
  flaggedAt: string | null;
  flaggedById: number | null;
  createdAt: string;
  updatedAt: string;
  category: { id: number; name: string; slug: string };
  unit: { id: number; code: string; name: string; symbol: string };
  vendorProfile: { id: number; userId: number; businessName: string };
  flaggedBy: { id: number; name: string } | null;
}

export type AdminProductsStatusFilter = 'all' | 'flagged' | 'active';

export interface AdminProductsQuery {
  status?: AdminProductsStatusFilter;
  search?: string;
  vendorUserId?: number;
  page?: number;
  limit?: number;
}

export interface AdminProductsResult {
  items: AdminModerationProduct[];
  pagination: OfficerPagination;
}

export interface AdminCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
}

export interface CreateCategoryPayload {
  name: string;
  description?: string;
  icon?: string;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string;
  icon?: string;
}

export interface AdminSetWardResult {
  id: number;
  wardId: number;
  municipality: string;
  verificationStatus: VerificationStatus;
  cancelledClaims: number;
}

export interface AdminRevokeResult {
  id: number;
  role: UserRole;
  status: VerificationStatus;
  verifiedAt: string;
  cancelledClaims: number;
}

export interface AdminRemoveFlaggedResult {
  deletedCount: number;
  message: string;
}
