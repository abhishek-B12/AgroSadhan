import type {
  AdminModerationProduct,
  AdminOfficerItem,
  AdminUserSummary,
  AdminVendorSummary,
} from './types/admin';
import type { CatalogProduct } from './types/catalog';
import type {
  OfficerClaimSummary,
  PendingVerificationAccount,
} from './types/officer';
import type { SessionUser, UserRole, VerificationStatus } from './types/session';

function canRoleEditWard(role: UserRole | null): boolean {
  return role === 'FARMER' || role === 'VENDOR';
}

function canRoleRevoke(
  role: UserRole | null,
  status: VerificationStatus | null,
): boolean {
  if (role !== 'FARMER' && role !== 'VENDOR') {
    return false;
  }
  return status === 'VERIFIED' || status === null;
}

export function mergeAdminUsersDirectory(input: {
  selfAdmin: SessionUser | null;
  officers: AdminOfficerItem[];
  pendingAccounts: PendingVerificationAccount[];
  claims: OfficerClaimSummary[];
  adminProducts: AdminModerationProduct[];
  publicProducts: CatalogProduct[];
}): AdminUserSummary[] {
  const byId = new Map<number, AdminUserSummary>();

  const upsert = (entry: AdminUserSummary) => {
    const prev = byId.get(entry.id);
    if (!prev) {
      byId.set(entry.id, entry);
      return;
    }
    const sources = Array.from(new Set([...prev.sources, ...entry.sources]));
    const role = prev.role ?? entry.role;
    const verificationStatus =
      prev.verificationStatus ?? entry.verificationStatus;
    byId.set(entry.id, {
      id: entry.id,
      name: prev.name || entry.name,
      email: prev.email ?? entry.email,
      phone: prev.phone ?? entry.phone,
      role,
      isVerified: prev.isVerified ?? entry.isVerified,
      verificationStatus,
      municipalityId: prev.municipalityId ?? entry.municipalityId,
      municipalityName: prev.municipalityName ?? entry.municipalityName,
      wardId: prev.wardId ?? entry.wardId,
      wardNumber: prev.wardNumber ?? entry.wardNumber,
      officerPost: prev.officerPost ?? entry.officerPost,
      createdAt: prev.createdAt ?? entry.createdAt,
      sources,
      canEditWard: canRoleEditWard(role),
      canRevoke: canRoleRevoke(role, verificationStatus),
    });
  };

  if (input.selfAdmin) {
    const s = input.selfAdmin;
    upsert({
      id: s.id,
      name: s.name,
      email: s.email,
      phone: s.phone,
      role: s.role,
      isVerified: s.isVerified,
      verificationStatus: s.verificationStatus,
      municipalityId: s.ward?.municipality?.id ?? s.municipality?.id ?? null,
      municipalityName:
        s.ward?.municipality?.name ?? s.municipality?.name ?? null,
      wardId: s.ward?.id ?? s.wardId ?? null,
      wardNumber: s.ward?.wardNumber ?? s.wardNumber ?? null,
      officerPost: s.officerPost ?? null,
      createdAt: s.createdAt ?? null,
      sources: ['self'],
      canEditWard: false,
      canRevoke: false,
    });
  }

  for (const officer of input.officers) {
    upsert({
      id: officer.id,
      name: officer.name,
      email: officer.email,
      phone: officer.phone,
      role: 'OFFICER',
      isVerified: null,
      verificationStatus: null,
      municipalityId: null,
      municipalityName: officer.municipality,
      wardId: null,
      wardNumber: officer.wardNumber,
      officerPost: officer.officerPost,
      createdAt: officer.createdAt,
      sources: ['officer'],
      canEditWard: false,
      canRevoke: false,
    });
  }

  for (const pending of input.pendingAccounts) {
    upsert({
      id: pending.id,
      name: pending.name,
      email: pending.email,
      phone: pending.phone,
      role: pending.role,
      isVerified: true,
      verificationStatus: 'PENDING_VERIFICATION',
      municipalityId: pending.ward?.municipality?.id ?? null,
      municipalityName: pending.ward?.municipality?.name ?? null,
      wardId: pending.ward?.id ?? null,
      wardNumber: pending.ward?.wardNumber ?? null,
      officerPost: null,
      createdAt: pending.createdAt,
      sources: ['pending_verification'],
      canEditWard: true,
      canRevoke: false,
    });
  }

  for (const claim of input.claims) {
    const status: VerificationStatus | null =
      claim.status === 'PENDING' ? 'VERIFIED' : null;
    upsert({
      id: claim.farmerId,
      name: claim.farmerName,
      email: null,
      phone: claim.farmerPhone,
      role: 'FARMER',
      isVerified: null,
      verificationStatus: status,
      municipalityId: null,
      municipalityName: null,
      wardId: null,
      wardNumber: null,
      officerPost: null,
      createdAt: null,
      sources: ['claim'],
      canEditWard: true,
      canRevoke: canRoleRevoke('FARMER', status),
    });
  }

  const publicVendorIds = new Set<number>();
  for (const pub of input.publicProducts) {
    if (pub.vendorProfile?.user?.id) {
      publicVendorIds.add(pub.vendorProfile.user.id);
    }
  }

  for (const prod of input.adminProducts) {
    const uid = prod.vendorProfile.userId;
    const isPublicVerified = publicVendorIds.has(uid);
    const status: VerificationStatus | null = isPublicVerified
      ? 'VERIFIED'
      : null;
    upsert({
      id: uid,
      name: prod.vendorProfile.businessName,
      email: null,
      phone: null,
      role: 'VENDOR',
      isVerified: isPublicVerified ? true : null,
      verificationStatus: status,
      municipalityId: null,
      municipalityName: null,
      wardId: null,
      wardNumber: null,
      officerPost: null,
      createdAt: null,
      sources: ['product_owner'],
      canEditWard: true,
      canRevoke: canRoleRevoke('VENDOR', status),
    });
  }

  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
}

export function mergeAdminVendorsDirectory(input: {
  pendingAccounts: PendingVerificationAccount[];
  adminProducts: AdminModerationProduct[];
  publicProducts: CatalogProduct[];
}): AdminVendorSummary[] {
  const byUserId = new Map<number, AdminVendorSummary>();

  for (const acc of input.pendingAccounts) {
    if (acc.role !== 'VENDOR') continue;
    byUserId.set(acc.id, {
      userId: acc.id,
      vendorProfileId: acc.vendorProfile?.id ?? null,
      businessName: acc.vendorProfile?.businessName || acc.name,
      ownerName: acc.name,
      ownerEmail: acc.email,
      ownerPhone: acc.phone,
      panNumber: acc.vendorProfile?.panNumber ?? null,
      shopAddress: acc.vendorProfile?.shopAddress ?? null,
      municipalityName: acc.ward?.municipality?.name ?? null,
      wardNumber: acc.ward?.wardNumber ?? null,
      verificationStatus: 'PENDING_VERIFICATION',
      productCount: 0,
      flaggedCount: 0,
    });
  }

  for (const pub of input.publicProducts) {
    const uid = pub.vendorProfile?.user?.id;
    if (!uid) continue;
    const existing = byUserId.get(uid);
    const ward = pub.vendorProfile.user.ward;
    if (!existing) {
      byUserId.set(uid, {
        userId: uid,
        vendorProfileId: pub.vendorProfile.id,
        businessName: pub.vendorProfile.businessName,
        ownerName: null,
        ownerEmail: null,
        ownerPhone: pub.vendorProfile.user.phone,
        panNumber: null,
        shopAddress: pub.vendorProfile.shopAddress,
        municipalityName: ward?.municipality?.name ?? null,
        wardNumber: ward?.wardNumber ?? null,
        verificationStatus: 'VERIFIED',
        productCount: 0,
        flaggedCount: 0,
      });
    } else {
      existing.verificationStatus = 'VERIFIED';
      existing.ownerPhone = existing.ownerPhone ?? pub.vendorProfile.user.phone;
      existing.shopAddress =
        existing.shopAddress ?? pub.vendorProfile.shopAddress;
      existing.municipalityName =
        existing.municipalityName ?? ward?.municipality?.name ?? null;
      existing.wardNumber = existing.wardNumber ?? ward?.wardNumber ?? null;
    }
  }

  for (const prod of input.adminProducts) {
    const uid = prod.vendorProfile.userId;
    const existing = byUserId.get(uid);
    if (!existing) {
      byUserId.set(uid, {
        userId: uid,
        vendorProfileId: prod.vendorProfile.id,
        businessName: prod.vendorProfile.businessName,
        ownerName: null,
        ownerEmail: null,
        ownerPhone: null,
        panNumber: null,
        shopAddress: null,
        municipalityName: null,
        wardNumber: null,
        verificationStatus: 'UNKNOWN',
        productCount: 1,
        flaggedCount: prod.isFlagged ? 1 : 0,
      });
    } else {
      existing.productCount += 1;
      if (prod.isFlagged) {
        existing.flaggedCount += 1;
      }
    }
  }

  return Array.from(byUserId.values()).sort((a, b) => a.userId - b.userId);
}
