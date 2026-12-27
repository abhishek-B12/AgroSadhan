import { expect, type APIRequestContext, type Page } from '@playwright/test';

export interface OutboxEntry {
  destination: string;
  text: string;
  templateKey: string;
  createdAt: string;
}

const ASCII_TO_NEPALI: Record<string, string> = {
  '0': '०',
  '1': '१',
  '2': '२',
  '3': '३',
  '4': '४',
  '5': '५',
  '6': '६',
  '7': '७',
  '8': '८',
  '9': '९',
};

export function toDevanagariDigits(ascii: string): string {
  return ascii.replace(/[0-9]/g, (digit) => ASCII_TO_NEPALI[digit] ?? digit);
}

export async function waitForOutboxEntry(
  request: APIRequestContext,
  phone: string,
  templateKey: string,
  sinceIso?: string,
): Promise<OutboxEntry> {
  const sinceMs = sinceIso ? Date.parse(sinceIso) : 0;
  let found: OutboxEntry | undefined;

  await expect
    .poll(
      async () => {
        const res = await request.get(
          `/api/proxy/demo/outbox?phone=${encodeURIComponent(phone)}`,
        );
        if (!res.ok()) {
          return false;
        }
        const json = (await res.json()) as { data?: OutboxEntry[] };
        const items = Array.isArray(json.data) ? json.data : [];
        const sorted = [...items].sort(
          (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
        );
        found = sorted.find(
          (item) =>
            item.templateKey === templateKey &&
            (!sinceIso || Date.parse(item.createdAt) >= sinceMs - 2000),
        );
        return Boolean(found);
      },
      { timeout: 10_000, intervals: [200, 400, 600] },
    )
    .toBe(true);

  if (!found) {
    throw new Error(`No outbox entry found for ${phone} (${templateKey})`);
  }
  return found;
}

export function extractOtpCode(entry: OutboxEntry): string {
  const match = entry.text.match(/\b(\d{6})\b/);
  if (!match?.[1]) {
    throw new Error(`Could not extract 6-digit OTP from: ${entry.text}`);
  }
  return match[1];
}

export async function selectBharatpurAndWard(page: Page): Promise<{
  municipalityId: number;
  wardId: number;
}> {
  const muniSelect = page.locator('select[name="municipalityId"]');
  await expect(muniSelect).toBeEnabled({ timeout: 10_000 });
  const option = muniSelect.locator('option', { hasText: 'Bharatpur' }).first();
  const muniValue = await option.getAttribute('value');
  if (!muniValue) {
    throw new Error('Bharatpur municipality option missing');
  }
  await muniSelect.selectOption(muniValue);

  const wardSelect = page.locator('select[name="wardId"]');
  await expect(wardSelect).toBeEnabled({ timeout: 10_000 });
  await expect(wardSelect.locator('option')).not.toHaveCount(1, {
    timeout: 10_000,
  });
  const firstWard = wardSelect.locator('option').nth(1);
  const wardValue = await firstWard.getAttribute('value');
  if (!wardValue) {
    throw new Error('Ward option missing for Bharatpur');
  }
  await wardSelect.selectOption(wardValue);

  return {
    municipalityId: Number.parseInt(muniValue, 10),
    wardId: Number.parseInt(wardValue, 10),
  };
}

export async function createAdminOfficerInvite(
  request: APIRequestContext,
  email: string,
  municipalityId: number,
  officerPost: string,
): Promise<string> {
  const apiUrl = process.env.API_URL?.trim() || 'http://localhost:3000/api/v1';
  const loginRes = await request.post(`${apiUrl}/auth/login`, {
    data: {
      identifier: 'admin@agrosadhan.gov.np',
      password: 'password123',
    },
  });
  expect(loginRes.status()).toBe(200);
  const loginJson = (await loginRes.json()) as {
    data?: { accessToken?: string };
  };
  const token = loginJson.data?.accessToken;
  if (!token) {
    throw new Error('Failed to get admin access token');
  }

  const inviteRes = await request.post(`${apiUrl}/admin/officer-invites`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { email, municipalityId, officerPost },
  });
  expect(inviteRes.status()).toBe(201);
  const inviteJson = (await inviteRes.json()) as {
    data?: { inviteCode?: string };
  };
  const inviteCode = inviteJson.data?.inviteCode;
  if (!inviteCode) {
    throw new Error('Admin invite response missing inviteCode');
  }
  return inviteCode;
}

export async function fillFarmerRegisterForm(
  page: Page,
  opts: {
    name: string;
    email: string;
    phone: string;
    citizenshipNumber: string;
    password: string;
    submitLabel: string;
  },
) {
  await page.locator('input[name="name"]').fill(opts.name);
  await page.locator('input[name="email"]').fill(opts.email);
  await page.locator('input[name="phone"]').fill(opts.phone);
  await page
    .locator('input[name="citizenshipNumber"]')
    .fill(opts.citizenshipNumber);
  await selectBharatpurAndWard(page);
  await page.locator('input[name="password"]').fill(opts.password);
  await page.locator('input[name="confirmPassword"]').fill(opts.password);
  await page.getByRole('button', { name: opts.submitLabel }).click();
}

export async function signInViaUi(
  page: Page,
  url: string,
  identifier: string,
  password: string,
  buttonName: string,
) {
  await page.goto(url);
  await page.locator('input[name="identifier"]').fill(identifier);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: buttonName }).click();
}
