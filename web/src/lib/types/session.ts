export type UserRole = 'FARMER' | 'VENDOR' | 'OFFICER' | 'ADMIN';

export type VerificationStatus =
  'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED' | 'UNVERIFIED';

export interface SessionMunicipality {
  id: number;
  name: string;
  code: string;
  district:
    | string
    | {
        id: number;
        name: string;
        province: { id: number; name: string; code: string };
      };
  province?: string;
}

export interface SessionVendorProfile {
  id: number;
  businessName: string;
  panNumber: string;
  shopAddress: string;
  description?: string | null;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isVerified: boolean;
  verificationStatus: VerificationStatus;
  verificationNotes?: string | null;
  verifiedAt?: string | null;
  citizenshipNumber?: string | null;
  officerPost?: string | null;
  wardId?: number | null;
  wardNumber?: number | null;
  ward?: {
    id: number;
    wardNumber: number;
    municipality: SessionMunicipality;
  } | null;
  municipality?: SessionMunicipality | null;
  vendorProfile?: SessionVendorProfile | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface DemoOutboxMessage {
  destination: string;
  text: string;
  templateKey: string;
  createdAt: string;
}
