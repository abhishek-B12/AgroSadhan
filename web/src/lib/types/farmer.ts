import type { CatalogScheme } from '../catalog';
import type { SessionUser } from './session';

export type DocumentOwnerRole = 'FARMER' | 'VENDOR';
export type FarmerDocumentType = 'CITIZENSHIP' | 'LAND_CERTIFICATE';
export type UserDocumentType = FarmerDocumentType | 'BUSINESS_REGISTRATION';

export interface UserDocument {
  id: number;
  type: UserDocumentType;
  originalName: string;
  sizeBytes: number;
  createdAt: string;
}

export type ClaimStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface FarmerClaimScheme {
  id: number;
  title: string;
  description: string;
  municipalityId: number;
  wardId: number | null;
  categoryId: number;
  unitId: number;
  subsidyPercentage: number;
  maxAmount: number;
  standardPrice: number | null;
  totalQuota: number;
  remainingQuota: number;
  perFarmerLimit: number;
  fiscalYear: string;
  deadline: string;
  status: string;
  municipality?: {
    id: number;
    name: string;
    code: string;
  } | null;
  category?: {
    id: number;
    name: string;
    slug: string;
  } | null;
  unit?: {
    id: number;
    code: string;
    name: string;
    symbol: string;
  } | null;
}

export interface FarmerClaim {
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
  verifiedAt: string | null;
  scheme: FarmerClaimScheme;
}

export interface ApplySubsidyPayload {
  schemeId: number;
  requestedUnits: number;
  citizenshipDocId: number;
  landCertificateDocId: number;
  landArea: string;
  remarks?: string;
}

export interface ApplySubsidyResult {
  message: string;
  application: FarmerClaim;
  remainingSchemeQuota: number;
}

export interface ClaimVoucher {
  applicationId?: number;
  voucherCode: string;
  collected?: boolean;
  collectedAt?: string | null;
  collectedByName?: string | null;
  collectedByPost?: string | null;
  farmerName: string;
  farmerPhone: string;
  citizenshipNumber: string | null;
  wardNumber: number | null;
  municipalityName: string | null;
  schemeTitle: string;
  fiscalYear: string;
  categoryName: string;
  unitSymbol: string;
  requestedUnits: number;
  standardPrice: number | null;
  subsidyPercentage: number;
  grantPerUnit: number | null;
  farmerPayPerUnit: number | null;
  totalGrant: number | null;
  totalFarmerPay: number | null;
  approvedAt: string | null;
  approvingOfficerName: string | null;
  approvingOfficerPost: string | null;
}

export type VoucherLookupResult =
  | { kind: 'ok'; voucher: ClaimVoucher }
  | { kind: 'not_approved'; message: string }
  | { kind: 'forbidden'; message: string }
  | { kind: 'not_found' };

export type NotificationParamValue =
  string | number | boolean | null | undefined;

export interface InAppNotification {
  id: number;
  templateKey: string;
  params: Record<string, NotificationParamValue> | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface NotificationsPageResult {
  items: InAppNotification[];
  pagination: NotificationsPagination;
}

export interface UpdateProfilePayload {
  name?: string;
  citizenshipNumber?: string;
}

export interface UpdatedProfileResponse {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: SessionUser['role'];
  citizenshipNumber: string | null;
  officerPost: string | null;
  updatedAt: string;
}

export interface SetWardResponse {
  message: string;
  ward: {
    id: number;
    wardNumber: number;
    municipality: {
      id: number;
      name: string;
    };
  };
}

export type ReadinessRuleId =
  | 'accountVerified'
  | 'wardSet'
  | 'municipalityMatch'
  | 'wardMatch'
  | 'schemeActive'
  | 'deadlineValid'
  | 'quotaRemaining'
  | 'allowanceRemaining'
  | 'citizenshipDoc'
  | 'landDoc';

export interface ReadinessCheckItem {
  id: ReadinessRuleId;
  passed: boolean;
  reason?: {
    key: string;
    values?: Record<string, string | number>;
  };
  fixHref?: string;
  fixLabelKey?: string;
}

export interface ClaimReadinessResult {
  checks: ReadinessCheckItem[];
  allPassed: boolean;
  alreadyClaimedUnits: number;
  remainingAllowance: number;
  allowedMaxUnits: number;
  citizenshipDocs: UserDocument[];
  landDocs: UserDocument[];
  defaultCitizenshipDocId: number | null;
  defaultLandDocId: number | null;
  scheme: CatalogScheme;
}
