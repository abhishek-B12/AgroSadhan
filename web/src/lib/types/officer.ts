import type { ClaimStatus, ClaimVoucher, UserDocument } from './farmer';
import type { SessionVendorProfile, VerificationStatus } from './session';

export type OfficerSchemeStatus = 'ACTIVE' | 'CLOSED' | 'DRAFT';
export type OfficerClaimsStatusFilter = 'all' | 'pending' | 'approved' | 'rejected';

export interface OfficerDashboardStats {
  municipalityId: number;
  activeSchemes: number;
  totalQuotaOfActiveSchemes: number;
  remainingQuotaOfActiveSchemes: number;
  pendingClaims: number;
  approvedClaims: number;
  rejectedClaims: number;
  pendingVerifications: number;
}

export interface OfficerPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface OfficerScheme {
  id: number;
  title: string;
  status: OfficerSchemeStatus;
  totalQuota: number;
  remainingQuota: number;
  perFarmerLimit: number;
  subsidyPercentage: number;
  maxAmount: number;
  standardPrice: number | null;
  fiscalYear: string;
  deadline: string;
  wardNumber: number | null;
  category: {
    id: number;
    name: string;
    slug: string;
  };
  unit: {
    id: number;
    code: string;
    symbol: string;
  };
  pendingClaimsCount: number;
}

export interface OfficerSchemesResult {
  items: OfficerScheme[];
  pagination: OfficerPagination;
}

export interface OfficerSchemesQuery {
  municipalityId?: number;
  status?: OfficerSchemeStatus;
  page?: number;
  limit?: number;
}

export interface OfficerClaimSummary {
  id: number;
  farmerId: number;
  farmerName: string;
  farmerPhone: string;
  citizenshipNumber: string | null;
  schemeId: number;
  schemeTitle: string;
  requestedUnits: number;
  status: ClaimStatus;
  appliedDate: string;
  verifiedAt: string | null;
  citizenshipDocId: number | null;
  landCertificateDocId: number | null;
  landArea: string;
}

export interface OfficerClaimsResult {
  items: OfficerClaimSummary[];
  pagination: OfficerPagination;
}

export interface OfficerClaimsQuery {
  municipalityId?: number;
  status?: OfficerClaimsStatusFilter;
  schemeId?: number;
  search?: string;
  page?: number;
  limit?: number;
}

export interface SchemeApplicationFarmerWard {
  id: number;
  wardNumber: number;
  municipality: {
    id?: number;
    name: string;
  };
}

export interface SchemeApplicationItem {
  id: number;
  schemeId: number;
  farmerId: number;
  requestedUnits: number;
  citizenshipDocId: number | null;
  landCertificateDocId: number | null;
  citizenshipDoc: string;
  landCertificateDoc: string;
  landArea: string;
  status: ClaimStatus;
  rejectionReason: string | null;
  remarks: string | null;
  appliedDate: string;
  verifiedById: number | null;
  verifiedAt: string | null;
  farmer: {
    id: number;
    name: string;
    email: string;
    phone: string;
    citizenshipNumber: string | null;
    ward: SchemeApplicationFarmerWard | null;
  };
  verifiedBy: {
    id: number;
    name: string;
    officerPost: string | null;
  } | null;
}

export interface PendingVerificationAccount {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'FARMER' | 'VENDOR';
  citizenshipNumber: string | null;
  verificationNotes?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  ward: {
    id: number;
    wardNumber: number;
    municipality: {
      id: number;
      name: string;
      code: string;
    };
  } | null;
  vendorProfile: SessionVendorProfile | null;
}

export interface PendingVerificationWithDocs {
  account: PendingVerificationAccount;
  documents: UserDocument[];
}

export interface CreateSchemePayload {
  title: string;
  description: string;
  municipalityId: number;
  wardId?: number;
  categoryId: number;
  unitId: number;
  subsidyPercentage: number;
  maxAmount: number;
  standardPrice?: number;
  totalQuota: number;
  perFarmerLimit?: number;
  fiscalYear: string;
  deadline: string;
  status?: 'ACTIVE' | 'DRAFT';
}

export interface ReviewApplicationPayload {
  status: 'APPROVED' | 'REJECTED';
  rejectionReason?: string;
  remarks?: string;
}

export interface ReviewVerificationPayload {
  status: 'VERIFIED' | 'REJECTED';
  notes?: string;
}

export interface ReviewVerificationResult {
  id: number;
  name: string;
  role: 'FARMER' | 'VENDOR';
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  cancelledClaims: number;
}

export type OfficerLoadResult<T> =
  | { kind: 'ok'; data: T }
  | { kind: 'phone_unverified'; message: string }
  | { kind: 'forbidden'; message: string }
  | { kind: 'bad_request'; message: string }
  | { kind: 'not_found'; message: string };

export type OfficerVoucherLookupResult =
  | { kind: 'ok'; voucher: ClaimVoucher }
  | { kind: 'phone_unverified'; message: string }
  | { kind: 'forbidden'; message: string }
  | { kind: 'not_approved'; message: string }
  | { kind: 'not_found'; message?: string }
  | { kind: 'invalid_format' };
