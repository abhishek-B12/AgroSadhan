import { expect, test } from '@playwright/test';
import {
  extractOtpCode,
  fillFarmerRegisterForm,
  signInViaUi,
  toDevanagariDigits,
  waitForOutboxEntry,
} from './auth-helpers';
import { cleanupTrackedAuthLeakAndAssert } from './db-cleanup-helpers';

const RUN_ID = `${Date.now()}`.slice(-7);
const EN_FARMER_PHONE = `989${RUN_ID}`;
const EN_FARMER_EMAIL = `e2e-farmer-en-${RUN_ID}@example.com`;
const NE_FARMER_PHONE = `988${RUN_ID}`;
const NE_FARMER_EMAIL = `e2e-farmer-ne-${RUN_ID}@example.com`;
const INITIAL_PASSWORD = 'FieldPass123';
const RESET_PASSWORD = 'UpdatedPass456';
const DUP_PROBE_EMAIL = `dup-${RUN_ID}@example.com`;

test.describe('AgroSadhan Authentication Flows', () => {
  test.afterAll(() => {
    cleanupTrackedAuthLeakAndAssert({
      label: 'auth.spec.ts',
      emails: [EN_FARMER_EMAIL, NE_FARMER_EMAIL, DUP_PROBE_EMAIL],
      phones: [EN_FARMER_PHONE, NE_FARMER_PHONE],
    });
  });
  test('keyboard navigation works and failed submit focuses role=alert summary', async ({
    page,
  }) => {
    await page.goto('/en/login');
    const identifier = page.locator('input[name="identifier"]');
    const password = page.locator('input[name="password"]');
    const toggle = page.getByRole('button', { name: 'Show password' });
    const submit = page.getByRole('button', { name: 'Sign In' });

    await identifier.focus();
    await expect(identifier).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(password).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(submit).toBeFocused();

    await page.keyboard.press('Enter');
    const alert = page.locator('[role="alert"]').first();
    await expect(alert).toBeVisible();
    await expect(alert).toBeFocused();
  });

  test('EN farmer registers, verifies phone via demo outbox, signs in with safe next redirect, and checks HttpOnly cookie', async ({
    page,
    context,
  }) => {
    await page.goto('/en/register');
    await fillFarmerRegisterForm(page, {
      name: 'Sita Kumari Rai',
      email: EN_FARMER_EMAIL,
      phone: EN_FARMER_PHONE,
      citizenshipNumber: '37-01-76-12345',
      password: INITIAL_PASSWORD,
      submitLabel: 'Register as Farmer',
    });

    await expect(page).toHaveURL(/\/en\/verify-phone$/);
    await expect(
      page.getByText(
        'Check your phone for a code. Already registered? Log in or reset your password.',
      ),
    ).toBeVisible();
    await expect(page.locator('input[name="phone"]')).toHaveValue(
      EN_FARMER_PHONE,
    );

    await page.getByRole('button', { name: 'Open demo inbox' }).click();
    await expect(
      page.getByRole('region', { name: 'Demo SMS Inbox' }),
    ).toBeVisible();

    const otpEntry = await waitForOutboxEntry(
      page.request,
      EN_FARMER_PHONE,
      'otp_phone_verification',
    );
    await page.locator('input[name="token"]').fill(extractOtpCode(otpEntry));
    await page.getByRole('button', { name: 'Verify Phone' }).click();

    await expect(
      page.getByText(
        'Phone verified. Your account awaits municipal document review.',
      ),
    ).toBeVisible();
    expect(
      await page.evaluate(() => window.sessionStorage.getItem('ag_auth_phone')),
    ).toBeNull();

    await signInViaUi(
      page,
      '/en/login?next=%2F%2Fevil.example',
      EN_FARMER_PHONE,
      INITIAL_PASSWORD,
      'Sign In',
    );
    await expect(page).toHaveURL(/\/en\/farmer$/);

    await page.goto('/en/login?next=%2F%2Fevil.example');
    await expect(page).toHaveURL(/\/en\/farmer$/);

    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === 'ag_session')?.httpOnly).toBe(true);
    const storageDump = await page.evaluate(
      () =>
        JSON.stringify(window.localStorage) +
        JSON.stringify(window.sessionStorage),
    );
    expect(storageDump).not.toContain('accessToken');
  });

  test('Nepali farmer registers, verifies with Devanagari phone and OTP, and signs in', async ({
    page,
  }) => {
    const devPhone = toDevanagariDigits(NE_FARMER_PHONE);
    await page.goto('/ne/register');
    await fillFarmerRegisterForm(page, {
      name: 'राम बहादुर थापा',
      email: NE_FARMER_EMAIL,
      phone: devPhone,
      citizenshipNumber: '३७-०१-७६-१२३४५',
      password: INITIAL_PASSWORD,
      submitLabel: 'किसान खाता दर्ता गर्नुहोस्',
    });

    await expect(page).toHaveURL(/\/ne\/verify-phone$/);
    const otpEntry = await waitForOutboxEntry(
      page.request,
      NE_FARMER_PHONE,
      'otp_phone_verification',
    );
    const devCode = toDevanagariDigits(extractOtpCode(otpEntry));

    await page.locator('input[name="phone"]').fill(devPhone);
    await page.locator('input[name="token"]').fill(devCode);
    await page.getByRole('button', { name: 'नम्बर प्रमाणित गर्नुहोस्' }).click();
    await expect(
      page.getByText(
        'मोबाइल नम्बर प्रमाणित भयो। अब तपाईंको खाता नगरपालिकाको कागजात समीक्षाको प्रतीक्षामा छ।',
      ),
    ).toBeVisible();

    await signInViaUi(
      page,
      '/ne/login',
      devPhone,
      INITIAL_PASSWORD,
      'लगइन गर्नुहोस्',
    );
    await expect(page).toHaveURL(/\/ne\/farmer$/);
  });

  test('duplicate phone registration shows same neutral message and sends registration_attempt', async ({
    page,
  }) => {
    const sinceIso = new Date().toISOString();
    await page.goto('/en/register');
    await fillFarmerRegisterForm(page, {
      name: 'Duplicate Probe User',
      email: `dup-${RUN_ID}@example.com`,
      phone: EN_FARMER_PHONE,
      citizenshipNumber: '37-01-76-99999',
      password: INITIAL_PASSWORD,
      submitLabel: 'Register as Farmer',
    });

    await expect(page).toHaveURL(/\/en\/verify-phone$/);
    await expect(
      page.getByText(
        'Check your phone for a code. Already registered? Log in or reset your password.',
      ),
    ).toBeVisible();

    const alertEntry = await waitForOutboxEntry(
      page.request,
      EN_FARMER_PHONE,
      'registration_attempt',
      sinceIso,
    );
    expect(alertEntry.templateKey).toBe('registration_attempt');
  });

  test('forgot and reset password work end to end and login redirects safely for /\\evil.example', async ({
    page,
  }) => {
    const sinceIso = new Date().toISOString();
    await page.goto('/en/forgot-password');
    await page.locator('input[name="phone"]').fill(EN_FARMER_PHONE);
    await page.getByRole('button', { name: 'Send Reset Code' }).click();
    await expect(
      page.getByText(
        'If an account is registered with that mobile number, a reset code has been sent via SMS.',
      ),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Enter Reset Code' }).click();

    await expect(page).toHaveURL(/\/en\/reset-password$/);
    await expect(page.locator('input[name="phone"]')).toHaveValue(
      EN_FARMER_PHONE,
    );

    const resetEntry = await waitForOutboxEntry(
      page.request,
      EN_FARMER_PHONE,
      'otp_password_reset',
      sinceIso,
    );
    await page.locator('input[name="token"]').fill(extractOtpCode(resetEntry));
    await page.locator('input[name="newPassword"]').fill(RESET_PASSWORD);
    await page.locator('input[name="confirmPassword"]').fill(RESET_PASSWORD);
    await page.getByRole('button', { name: 'Update Password' }).click();

    await expect(page).toHaveURL(/\/en\/login\?reset=1$/);
    await expect(
      page.getByText('Your password has been updated. You can now sign in.'),
    ).toBeVisible();

    await signInViaUi(
      page,
      '/en/login?next=%2F%5Cevil.example',
      EN_FARMER_EMAIL,
      RESET_PASSWORD,
      'Sign In',
    );
    await expect(page).toHaveURL(/\/en\/farmer$/);
  });
});
