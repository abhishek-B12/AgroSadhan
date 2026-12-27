import type { APIRequestContext } from '@playwright/test';
import {
  apiLogin,
  postForId,
  removeCatalogFixtureRows,
  seedFixtureProducts,
} from './catalog-fixture-cleanup';

export interface PublicCatalogFixture {
  runId: string;
  adminToken: string;
  vendorToken: string;
  liveCategoryId: number;
  noSchemeCategoryId: number;
  bharatpurMunicipalityId: number;
  bharatpurWard2Id: number;
  discountedProductId: number;
  discountedProductTitle: string;
  noSchemeProductId: number;
  noSchemeProductTitle: string;
  flaggedProductId: number;
  fillerProductIds: number[];
  liveSchemeId: number;
  liveSchemeTitle: string;
  wardSchemeId: number;
  wardSchemeTitle: string;
  expiredSchemeId: number;
  expiredSchemeTitle: string;
}

export async function createPublicCatalogFixture(
  request: APIRequestContext,
): Promise<PublicCatalogFixture> {
  const apiUrl = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
  const runId = `${Date.now()}`.slice(-6);

  const [adminToken, vendorToken, officerToken] = await Promise.all([
    apiLogin(request, apiUrl, 'admin@agrosadhan.gov.np', 'password123'),
    apiLogin(request, apiUrl, 'vendor@agrosadhan.com', 'password123'),
    apiLogin(request, apiUrl, 'officer@agrosadhan.gov.np', 'password123'),
  ]);

  const [muniRes, unitsRes] = await Promise.all([
    request.get(`${apiUrl}/geo/municipalities`),
    request.get(`${apiUrl}/units`),
  ]);
  const muniList =
    ((await muniRes.json()) as { data?: Array<{ id: number; name: string }> })
      .data ?? [];
  const unitsList =
    ((await unitsRes.json()) as { data?: Array<{ id: number; code: string }> })
      .data ?? [];

  const bharatpur =
    muniList.find((m) => m.name.includes('Bharatpur')) ?? muniList[0];
  const bagUnit = unitsList.find((u) => u.code === 'BAG') ?? unitsList[0];
  if (!bharatpur || !bagUnit) {
    throw new Error('Missing seeded municipality or measurement unit');
  }

  const wardsRes = await request.get(
    `${apiUrl}/geo/municipalities/${bharatpur.id}/wards`,
  );
  const wardsList =
    (
      (await wardsRes.json()) as {
        data?: Array<{ id: number; wardNumber: number }>;
      }
    ).data ?? [];
  const ward2 = wardsList.find((w) => w.wardNumber === 2) ?? wardsList[0];
  if (!ward2) {
    throw new Error('Missing Ward 2 in Bharatpur municipality');
  }

  const liveCategoryId = await postForId(
    request,
    `${apiUrl}/admin/categories`,
    adminToken,
    {
      name: `Irrigant Grants ${runId}`,
      description: `Fixture category ${runId}`,
      icon: 'droplets',
    },
    'Create live category',
  );
  const noSchemeCategoryId = await postForId(
    request,
    `${apiUrl}/admin/categories`,
    adminToken,
    {
      name: `Plain Tools ${runId}`,
      description: `Fixture category ${runId}`,
      icon: 'wrench',
    },
    'Create plain category',
  );

  const products = await seedFixtureProducts(request, {
    apiUrl,
    runId,
    adminToken,
    vendorToken,
    liveCategoryId,
    noSchemeCategoryId,
    bagUnitId: bagUnit.id,
  });

  const futureDeadline = new Date(
    Date.now() + 5 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const liveSchemeTitle = `Bharatpur Drip Allocation ${runId}`;
  const liveSchemeId = await postForId(
    request,
    `${apiUrl}/subsidies/schemes`,
    officerToken,
    {
      title: liveSchemeTitle,
      description: 'Municipal equipment support allocated across wards.',
      municipalityId: bharatpur.id,
      categoryId: liveCategoryId,
      unitId: bagUnit.id,
      subsidyPercentage: 35,
      maxAmount: 1500,
      standardPrice: 3600,
      totalQuota: 40,
      perFarmerLimit: 2,
      fiscalYear: '2082/83',
      deadline: futureDeadline,
      status: 'ACTIVE',
    },
    'Create live scheme',
  );

  const wardFutureDeadline = new Date(
    Date.now() + 10 * 24 * 60 * 60 * 1000,
  ).toISOString();
  const wardSchemeTitle = `Bharatpur Ward 2 Tool Support ${runId}`;
  const wardSchemeId = await postForId(
    request,
    `${apiUrl}/subsidies/schemes`,
    officerToken,
    {
      title: wardSchemeTitle,
      description: 'Targeted municipal grant for Ward 2 farmers.',
      municipalityId: bharatpur.id,
      wardId: ward2.id,
      categoryId: liveCategoryId,
      unitId: bagUnit.id,
      subsidyPercentage: 30,
      maxAmount: 2000,
      standardPrice: 3600,
      totalQuota: 12,
      perFarmerLimit: 2,
      fiscalYear: '2082/83',
      deadline: wardFutureDeadline,
      status: 'ACTIVE',
    },
    'Create ward scheme',
  );

  const expiredSchemeTitle = `Expired Irrigation Drive ${runId}`;
  const expiredSchemeId = await postForId(
    request,
    `${apiUrl}/subsidies/schemes`,
    officerToken,
    {
      title: expiredSchemeTitle,
      description: 'Completed grant cycle kept solely to confirm expiry UI.',
      municipalityId: bharatpur.id,
      categoryId: liveCategoryId,
      unitId: bagUnit.id,
      subsidyPercentage: 25,
      maxAmount: 900,
      totalQuota: 20,
      perFarmerLimit: 1,
      fiscalYear: '2081/82',
      deadline: '2025-01-01T00:00:00.000Z',
      status: 'ACTIVE',
    },
    'Create expired scheme',
  );

  return {
    runId,
    adminToken,
    vendorToken,
    liveCategoryId,
    noSchemeCategoryId,
    bharatpurMunicipalityId: bharatpur.id,
    bharatpurWard2Id: ward2.id,
    ...products,
    liveSchemeId,
    liveSchemeTitle,
    wardSchemeId,
    wardSchemeTitle,
    expiredSchemeId,
    expiredSchemeTitle,
  };
}

export async function teardownPublicCatalogFixture(
  request: APIRequestContext,
  fixture: PublicCatalogFixture,
): Promise<void> {
  await removeCatalogFixtureRows(request, {
    adminToken: fixture.adminToken,
    vendorToken: fixture.vendorToken,
    productIds: [
      fixture.discountedProductId,
      fixture.noSchemeProductId,
      fixture.flaggedProductId,
      ...fixture.fillerProductIds,
    ],
    noSchemeCategoryId: fixture.noSchemeCategoryId,
    liveCategoryId: fixture.liveCategoryId,
    schemeIds: [
      fixture.liveSchemeId,
      fixture.wardSchemeId,
      fixture.expiredSchemeId,
    ],
  });
}
