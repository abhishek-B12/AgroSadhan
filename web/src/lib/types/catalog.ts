export type SchemeStatus = 'ACTIVE' | 'CLOSED' | 'DRAFT';

export interface CatalogCategory {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
}

export interface CatalogMunicipality {
  id: number;
  name: string;
  code: string;
  districtName: string;
  provinceName: string;
}

export interface CatalogWard {
  id: number;
  wardNumber: number;
}

export interface CatalogUnit {
  id: number;
  code: string;
  name: string;
  symbol: string;
}

export interface CatalogVendorWard {
  id: number;
  wardNumber: number;
  municipality: {
    id: number;
    name: string;
    code: string;
    district?: { name: string; province?: { name: string } };
  };
}

export interface CatalogProduct {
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
  createdAt: string;
  category: { id: number; name: string; slug: string };
  unit: CatalogUnit;
  vendorProfile: {
    id: number;
    businessName: string;
    shopAddress: string;
    user: {
      id: number;
      name: string;
      phone: string;
      ward: CatalogVendorWard | null;
    };
  };
}

export interface CatalogPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CatalogProductsResult {
  items: CatalogProduct[];
  pagination: CatalogPagination;
}

export interface CatalogSubsidyEstimate {
  schemeId: number;
  title: string;
  municipalityId: number;
  municipalityName: string;
  wardNumber: number | null;
  subsidyPercentage: number;
  maxAmount: number;
  remainingQuota: number;
  deadline: string;
  estimatedGrant: number;
  estimatedFarmerPrice: number;
  isEstimate: boolean;
}

export interface CatalogSubsidyEstimatesResult {
  sellingPrice: number;
  estimates: CatalogSubsidyEstimate[];
}

export interface CatalogScheme {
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
  status: SchemeStatus;
  createdAt: string;
  municipality: {
    id: number;
    name: string;
    code: string;
    district?: { name: string; province?: { name: string } };
  };
  ward: { id: number; wardNumber: number } | null;
  category: { id: number; name: string; slug: string };
  unit: CatalogUnit;
  officer: { id: number; name: string; officerPost: string | null } | null;
  _count?: { applications: number };
}

export interface ProductQuery {
  search?: string;
  categoryId?: number;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  municipalityId?: number;
  wardId?: number;
  subsidyAvailable?: boolean;
  page?: number;
  limit?: number;
}

export interface SchemeQuery {
  municipalityId?: number;
  categoryId?: number;
  status?: SchemeStatus;
}
