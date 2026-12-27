import { expect, test } from '@playwright/test';
import { holdConfirmButton } from './hold-helpers';
import {
  cleanupAdminArtifactsAndAssert,
  createApiProduct,
  createVerifiedApiVendor,
  getAdminBaselineCounts,
  getMaxNotificationId,
} from './admin-fixtures';
import type { FullSuiteCounts } from './db-cleanup-helpers';
import { loginInBrowser } from './farmer-portal-helpers';
import { clearRateLimits } from './officer-cleanup';
import {
  apiLoginToken,
  createGeoAndCatalogIds,
} from './officer-fixtures';

const RUN_ID = `${Date.now()}`.slice(-6);

test.describe('AgroSadhan Admin Categories, Vendors & Product Moderation', () => {
  let beforeCounts: FullSuiteCounts;
  let maxNotifIdBefore = 0;
  const emails: string[] = [];
  const phones: string[] = [];
  const productIds: number[] = [];
  const categoryNames: string[] = [];

  test.beforeAll(() => {
    clearRateLimits();
    beforeCounts = getAdminBaselineCounts();
    maxNotifIdBefore = getMaxNotificationId();
  });

  test.afterAll(() => {
    cleanupAdminArtifactsAndAssert({
      label: 'admin-vendors-cats-mod.spec.ts',
      beforeCounts,
      emails,
      phones,
      productIds,
      categoryNames,
      maxNotifIdBefore,
    });
  });

  test('categories support create, edit, unused delete, and linked count 400 refusal', async ({
    page,
  }) => {
    const tempCatName = `Greenhouse Film ${RUN_ID}`;
    const renamedCatName = `Solar Dryer ${RUN_ID}`;
    categoryNames.push(tempCatName, renamedCatName);

    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    await page.goto('/en/admin/categories');

    await page.getByRole('button', { name: 'Add Category' }).click();
    const modal = page.getByRole('dialog');
    await modal.getByLabel('Category Name').fill(tempCatName);
    await expect(modal.getByLabel('URL Slug Preview')).toHaveValue(
      `greenhouse-film-${RUN_ID}`,
    );
    await modal.getByLabel('Display Icon').selectOption('droplets');
    await modal
      .getByLabel('Description')
      .fill('UV treated greenhouse plastic sheets.');
    await modal.getByRole('button', { name: 'Create Category' }).click();
    await expect(page.locator('tbody tr[data-category-id]', { hasText: tempCatName })).toBeVisible();

    const createdCard = page.locator('tbody tr[data-category-id]', {
      hasText: tempCatName,
    });
    await createdCard.getByRole('button', { name: 'Edit' }).click();
    const editModal = page.getByRole('dialog');
    await expect(editModal.getByLabel('URL Slug Preview')).toBeDisabled();
    await editModal.getByLabel('Category Name').fill(renamedCatName);
    await editModal.getByRole('button', { name: 'Save' }).click();
    await expect(
      page.locator('tbody tr[data-category-id]', { hasText: renamedCatName }),
    ).toBeVisible();

    const renamedCard = page.locator('tbody tr[data-category-id]', {
      hasText: renamedCatName,
    });
    await renamedCard.getByRole('button', { name: 'Delete' }).click();
    await holdConfirmButton(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Delete Category' }),
    );
    await expect(page.locator('[data-category-id]', { hasText: renamedCatName })).toHaveCount(0);

    const linkedCard = page
      .locator('tbody tr[data-category-id]', { hasText: 'Seeds & Seedlings' })
      .first();
    await linkedCard.getByRole('button', { name: 'Delete' }).click();
    const linkedModal = page.getByRole('dialog');
    await holdConfirmButton(
      page,
      linkedModal.getByRole('button', { name: 'Delete Category' }),
    );
    await expect(linkedModal.getByRole('alert')).toContainText(/product/i);
    await expect(linkedModal.getByRole('alert')).toContainText(/scheme/i);
  });

  test('moderation flag hides public listing & notifies vendor, unflag restores, bulk remove and delete remove rows', async ({
    page,
    browser,
  }) => {
    const officerToken = await apiLoginToken(
      page.request,
      'officer@agrosadhan.gov.np',
    );
    const geo = await createGeoAndCatalogIds(page.request);

    const vendorEmail = `e2e-adm-modv-${RUN_ID}@example.com`;
    const vendorPhone = `9834${RUN_ID}`;
    const businessName = `Moderation Seeds House ${RUN_ID}`;
    emails.push(vendorEmail);
    phones.push(vendorPhone);

    const vendor = await createVerifiedApiVendor(page.request, {
      name: 'Nabin Adhikari',
      email: vendorEmail,
      phone: vendorPhone,
      wardId: geo.bharatpurWard2Id,
      citizenshipNumber: `40-11-${RUN_ID}`,
      businessName,
      panNumber: `602${RUN_ID}`,
      officerToken,
    });

    const titleFlag = `Flag Target Sprayer ${RUN_ID}`;
    const titleBulkOne = `Bulk Cleanup One ${RUN_ID}`;
    const titleBulkTwo = `Bulk Cleanup Two ${RUN_ID}`;
    const titleDelete = `Single Delete Item ${RUN_ID}`;

    const [pFlag, pBulk1, pBulk2, pDel] = await Promise.all([
      createApiProduct(page.request, vendor.token, {
        title: titleFlag,
        categoryId: geo.categoryId,
        unitId: geo.unitId,
      }),
      createApiProduct(page.request, vendor.token, {
        title: titleBulkOne,
        categoryId: geo.categoryId,
        unitId: geo.unitId,
      }),
      createApiProduct(page.request, vendor.token, {
        title: titleBulkTwo,
        categoryId: geo.categoryId,
        unitId: geo.unitId,
      }),
      createApiProduct(page.request, vendor.token, {
        title: titleDelete,
        categoryId: geo.categoryId,
        unitId: geo.unitId,
      }),
    ]);
    productIds.push(pFlag, pBulk1, pBulk2, pDel);

    await loginInBrowser(page, 'admin@agrosadhan.gov.np');
    await page.goto(`/en/admin/moderation?status=all&search=${encodeURIComponent(RUN_ID)}`);

    const flagRow = page.locator(`tbody tr[data-admin-product-id="${pFlag}"]`);
    await flagRow.getByRole('button', { name: 'Flag', exact: true }).click();
    const flagModal = page.getByRole('dialog');
    await flagModal
      .getByLabel('Flag Reason')
      .fill('Unverified weight label claim');
    await flagModal.getByRole('button', { name: 'Confirm Flag' }).click();
    await expect(flagRow).toContainText('Flagged');

    await page.goto(`/en/marketplace?search=${encodeURIComponent(titleFlag)}`);
    await expect(page.getByText(titleFlag)).toHaveCount(0);

    const vCtx = await browser.newContext();
    const vPage = await vCtx.newPage();
    await loginInBrowser(vPage, vendorEmail, 'VendorPass123');
    await vPage.goto('/en/vendor/products');
    await expect(
      vPage.locator('tbody tr', { hasText: 'Unverified weight label claim' }),
    ).toBeVisible();
    await vPage.goto('/en/account/notifications');
    await expect(
      vPage.getByText(new RegExp(`${titleFlag}.*Unverified weight label claim`)),
    ).toBeVisible();
    await vCtx.close();

    await page.goto(`/en/admin/moderation?status=flagged&search=${encodeURIComponent(titleFlag)}`);
    await page
      .locator(`tbody tr[data-admin-product-id="${pFlag}"]`)
      .getByRole('button', { name: 'Unflag' })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Confirm Unflag' })
      .click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto(`/en/marketplace?search=${encodeURIComponent(titleFlag)}`);
    await expect(page.getByText(titleFlag)).toBeVisible();

    await page.goto(`/en/admin/vendors/${vendor.userId}`);
    for (const pid of [pBulk1, pBulk2]) {
      const card = page.locator(`[data-admin-product-id="${pid}"]`);
      await card.getByRole('button', { name: 'Flag', exact: true }).click();
      await page
        .getByRole('dialog')
        .getByLabel('Flag Reason')
        .fill('Expired certification document');
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Confirm Flag' })
        .click();
      await expect(card).toContainText('Flagged');
    }

    await page.goto('/en/admin/vendors');
    const vCard = page.locator(`tbody tr[data-vendor-user-id="${vendor.userId}"]`);
    await expect(vCard).toContainText('2');
    await vCard.getByRole('button', { name: '2' }).click();
    await holdConfirmButton(
      page,
      page.getByRole('dialog').getByRole('button', { name: /Delete 2 Flagged/i }),
    );
    await expect(vCard).not.toContainText('2 flagged');

    await page.goto(`/en/admin/moderation?status=all&search=${encodeURIComponent(titleDelete)}`);
    const delRow = page.locator(`tbody tr[data-admin-product-id="${pDel}"]`);
    await delRow.getByRole('button', { name: 'Delete' }).click();
    await holdConfirmButton(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Delete Product' }),
    );
    await expect(delRow).toHaveCount(0);
  });
});
