import type { CatalogPagination, CatalogUnit } from './catalog';

export interface VendorDashboardProfile {
  id: number;
  businessName: string;
  panNumber: string;
  shopAddress: string;
}

export interface VendorDashboardStats {
  totalProducts: number;
  inStockProducts: number;
  outOfStockProducts: number;
  lowStockAlertCount: number;
}

export interface VendorLowStockItem {
  id: number;
  title: string;
  stockQuantity: number;
  price: number;
  unit: {
    symbol: string;
  };
}

export interface VendorCategorySummary {
  categoryId: number;
  categoryName: string;
  productCount: number;
}

export interface VendorProduct {
  id: number;
  vendorProfileId: number;
  categoryId: number;
  unitId: number;
  title: string;
  description: string;
  price: number;
  discountPercent: number;
  stockQuantity: number;
  imageUrl: string | null;
  isFlagged: boolean;
  flagReason: string | null;
  flaggedAt: string | null;
  hiddenFromBuyers?: boolean;
  createdAt: string;
  updatedAt: string;
  category: {
    id?: number;
    name: string;
    slug?: string;
  };
  unit: Partial<CatalogUnit> & { symbol: string };
}

export interface VendorDashboardData {
  vendorProfile: VendorDashboardProfile;
  stats: VendorDashboardStats;
  lowStockItems: VendorLowStockItem[];
  categoriesSummary: VendorCategorySummary[];
  recentProducts: VendorProduct[];
}

export interface VendorProfileDetails {
  id: number;
  userId: number;
  businessName: string;
  panNumber: string;
  shopAddress: string;
  description: string | null;
  verificationStatus?: string;
  reReviewTriggered?: boolean;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: number;
    name: string;
    email: string;
    phone: string;
    isVerified: boolean;
    ward?: {
      id: number;
      wardNumber: number;
      municipality?: {
        id: number;
        name: string;
        code: string;
      } | null;
    } | null;
  };
}

export interface VendorMyProductsResult {
  items: VendorProduct[];
  pagination: CatalogPagination;
}

export interface CreateVendorProductPayload {
  title: string;
  description: string;
  categoryId: number;
  unitId: number;
  price: number;
  discountPercent: number;
  stockQuantity: number;
}

export type UpdateVendorProductPayload = Partial<CreateVendorProductPayload>;

export interface UpdateVendorProfilePayload {
  businessName?: string;
  panNumber?: string;
  shopAddress?: string;
  description?: string;
}

export interface VendorWriteBlockedState {
  blocked: true;
  reason: 'unverified' | 'forbidden';
  message: string;
}
