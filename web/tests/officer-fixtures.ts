import { expect, type APIRequestContext } from '@playwright/test';
import {
  createAdminOfficerInvite,
  extractOtpCode,
  waitForOutboxEntry,
} from './auth-helpers';
import { TINY_PDF, TINY_PNG } from './farmer-portal-helpers';

const API_URL = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';

export async function apiLoginToken(
  request: APIRequestContext,
  identifier: string,
  password = 'password123',
): Promise<string> {
  const res = await request.post(`${API_URL}/auth/login`, {
    data: { identifier, password },
  });
  expect(res.status()).toBe(200);
  const token = (
    (await res.json()) as { data?: { accessToken?: string } }
  ).data?.accessToken;
  if (!token) throw new Error(`Missing access token for ${identifier}`);
  return token;
}

export async function uploadApiDocument(
  request: APIRequestContext,
  token: string,
  type: 'CITIZENSHIP' | 'LAND_CERTIFICATE' | 'BUSINESS_REGISTRATION',
  filename: string,
): Promise<number> {
  const isPdf = filename.endsWith('.pdf');
  const res = await request.post(`${API_URL}/users/me/documents`, {
    headers: { Authorization: `Bearer ${token}` },
    multipart: {
      type,
      file: {
        name: filename,
        mimeType: isPdf ? 'application/pdf' : 'image/png',
        buffer: isPdf ? TINY_PDF : TINY_PNG,
      },
    },
  });
  expect(res.status()).toBe(201);
  const id = ((await res.json()) as { data?: { id?: number } }).data?.id;
  if (!id) throw new Error(`Missing uploaded doc id for ${type}`);
  return id;
}

export async function createApiFarmerAndVerifyPhone(
  request: APIRequestContext,
  opts: {
    name: string;
    email: string;
    phone: string;
    wardId: number;
    citizenshipNumber: string;
    password?: string;
  },
): Promise<{ userId: number; token: string }> {
  const password = opts.password ?? 'FarmerPass123';
  const regRes = await request.post(`${API_URL}/auth/register`, {
    data: {
      name: opts.name,
      email: opts.email,
      phone: opts.phone,
      password,
      role: 'FARMER',
      wardId: opts.wardId,
      citizenshipNumber: opts.citizenshipNumber,
    },
  });
  expect(regRes.status()).toBe(201);

  const otpMsg = await waitForOutboxEntry(
    request,
    opts.phone,
    'otp_phone_verification',
  );
  const verifyRes = await request.post(`${API_URL}/auth/verify-otp`, {
    data: { phone: opts.phone, token: extractOtpCode(otpMsg) },
  });
  expect(verifyRes.status()).toBe(200);

  const token = await apiLoginToken(request, opts.email, password);
  const meRes = await request.get(`${API_URL}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(meRes.status()).toBe(200);
  const userId = ((await meRes.json()) as { data?: { id?: number } }).data?.id;
  if (!userId) throw new Error(`Missing farmer id for ${opts.email}`);
  return { userId, token };
}

export async function verifyUserViaOfficerApi(
  request: APIRequestContext,
  officerToken: string,
  userId: number,
): Promise<void> {
  const res = await request.patch(`${API_URL}/users/${userId}/verification`, {
    headers: { Authorization: `Bearer ${officerToken}` },
    data: { status: 'VERIFIED', notes: 'API fixture verified.' },
  });
  expect(res.status()).toBe(200);
}

export async function createApiClaim(
  request: APIRequestContext,
  farmerToken: string,
  opts: {
    schemeId: number;
    requestedUnits: number;
    citizenshipDocId: number;
    landCertificateDocId: number;
    landArea: string;
  },
): Promise<{ id: number; appliedDate: string }> {
  const res = await request.post(`${API_URL}/subsidies/applications`, {
    headers: { Authorization: `Bearer ${farmerToken}` },
    data: opts,
  });
  expect(res.status()).toBe(201);
  const app = (
    (await res.json()) as {
      data?: { application?: { id?: number; appliedDate?: string } };
    }
  ).data?.application;
  if (!app?.id || !app.appliedDate) {
    throw new Error('Missing created claim payload');
  }
  return { id: app.id, appliedDate: app.appliedDate };
}

export async function registerInvitedOfficer(
  request: APIRequestContext,
  opts: {
    name: string;
    email: string;
    phone: string;
    municipalityId: number;
    wardId: number;
    verifyPhone: boolean;
    password?: string;
  },
): Promise<{ userId: number; token: string }> {
  const password = opts.password ?? 'OfficerPass123';
  const inviteCode = await createAdminOfficerInvite(
    request,
    opts.email,
    opts.municipalityId,
    'Agriculture Officer',
  );

  const regRes = await request.post(`${API_URL}/officers/register`, {
    data: {
      name: opts.name,
      email: opts.email,
      phone: opts.phone,
      password,
      officerPost: 'Agriculture Officer',
      wardId: opts.wardId,
      inviteCode,
    },
  });
  expect(regRes.status()).toBe(201);

  if (opts.verifyPhone) {
    const otpMsg = await waitForOutboxEntry(
      request,
      opts.phone,
      'otp_phone_verification',
    );
    const verifyRes = await request.post(`${API_URL}/auth/verify-otp`, {
      data: { phone: opts.phone, token: extractOtpCode(otpMsg) },
    });
    expect(verifyRes.status()).toBe(200);
  }

  const token = await apiLoginToken(request, opts.email, password);
  const meRes = await request.get(`${API_URL}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const userId = ((await meRes.json()) as { data?: { id?: number } }).data?.id;
  if (!userId) throw new Error(`Missing officer id for ${opts.email}`);
  return { userId, token };
}

export async function createGeoAndCatalogIds(request: APIRequestContext) {
  const [muniRes, catRes, unitRes] = await Promise.all([
    request.get(`${API_URL}/geo/municipalities`),
    request.get(`${API_URL}/categories`),
    request.get(`${API_URL}/units`),
  ]);
  const muniList =
    ((await muniRes.json()) as { data?: Array<{ id: number; name: string }> })
      .data ?? [];
  const cats =
    ((await catRes.json()) as { data?: Array<{ id: number; name: string }> })
      .data ?? [];
  const units =
    ((await unitRes.json()) as { data?: Array<{ id: number; code: string }> })
      .data ?? [];

  const bharatpur = muniList.find((m) => m.name.includes('Bharatpur'))!;
  const kathmandu = muniList.find((m) => m.name.includes('Kathmandu'))!;
  const [bWardsRes, kWardsRes] = await Promise.all([
    request.get(`${API_URL}/geo/municipalities/${bharatpur.id}/wards`),
    request.get(`${API_URL}/geo/municipalities/${kathmandu.id}/wards`),
  ]);
  const bWards =
    ((await bWardsRes.json()) as { data?: Array<{ id: number; wardNumber: number }> })
      .data ?? [];
  const kWards =
    ((await kWardsRes.json()) as { data?: Array<{ id: number; wardNumber: number }> })
      .data ?? [];

  return {
    bharatpurId: bharatpur.id,
    bharatpurWard2Id: (bWards.find((w) => w.wardNumber === 2) ?? bWards[0]).id,
    kathmanduId: kathmandu.id,
    kathmanduName: kathmandu.name,
    kathmanduWard1Id: kWards[0].id,
    categoryId: cats[0].id,
    unitId: units[0].id,
  };
}

export async function createApiScheme(
  request: APIRequestContext,
  token: string,
  opts: {
    title: string;
    municipalityId: number;
    categoryId: number;
    unitId: number;
    subsidyPercentage?: number;
    totalQuota?: number;
    perFarmerLimit?: number;
  },
): Promise<number> {
  const deadline = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
  const res = await request.post(`${API_URL}/subsidies/schemes`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      title: opts.title,
      description: 'Municipal officer console verification test scheme.',
      municipalityId: opts.municipalityId,
      categoryId: opts.categoryId,
      unitId: opts.unitId,
      subsidyPercentage: opts.subsidyPercentage ?? 40,
      maxAmount: 2000,
      standardPrice: 5000,
      totalQuota: opts.totalQuota ?? 20,
      perFarmerLimit: opts.perFarmerLimit ?? 2,
      fiscalYear: '2082/83',
      deadline,
      status: 'ACTIVE',
    },
  });
  expect(res.status()).toBe(201);
  const id = ((await res.json()) as { data?: { id?: number } }).data?.id;
  if (!id) throw new Error(`Missing scheme id for ${opts.title}`);
  return id;
}
