import { Injectable } from '@nestjs/common';
import { SmsProvider } from '../sms-provider';

const SPARROW_SMS_ENDPOINT = 'https://api.sparrowsms.com/v2/sms/';
const SPARROW_TIMEOUT_MS = 10_000;

interface SparrowApiResponse {
  count?: number;
  response_code?: number;
  response?: string;
}

/**
 * Normalizes a Nepal mobile number to the 10-digit format required by Sparrow SMS API v2.
 */
export function normalizeSparrowPhone(phone: string): string {
  let digits = String(phone || '').replace(/[^0-9]/g, '');
  if (digits.length === 13 && digits.startsWith('977')) {
    digits = digits.slice(3);
  }
  if (!/^[0-9]{10}$/.test(digits)) {
    throw new Error('Invalid recipient mobile number format for Sparrow SMS');
  }
  return digits;
}

/**
 * Production SMS provider using Sparrow SMS API v2 Push endpoint.
 */
@Injectable()
export class SparrowSmsProvider implements SmsProvider {
  async send(to: string, text: string): Promise<void> {
    const token = process.env.SPARROW_TOKEN?.trim() || '';
    const from = process.env.SPARROW_FROM?.trim() || '';

    if (!token || !from) {
      throw new Error('Sparrow SMS credentials are not configured');
    }

    const recipient = normalizeSparrowPhone(to);
    const body = new URLSearchParams({
      token,
      from,
      to: recipient,
      text,
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SPARROW_TIMEOUT_MS);

    try {
      const response = await fetch(SPARROW_SMS_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
        signal: controller.signal,
      });

      const rawText = await response.text();
      let parsed: SparrowApiResponse | null = null;
      try {
        parsed = rawText ? (JSON.parse(rawText) as SparrowApiResponse) : null;
      } catch {
        parsed = null;
      }

      if (!response.ok || Number(parsed?.response_code) !== 200) {
        const apiCode =
          parsed?.response_code !== undefined
            ? `code ${parsed.response_code}`
            : `HTTP ${response.status}`;
        const apiMsg = parsed?.response || 'SMS gateway rejected request';
        throw new Error(`Sparrow SMS failed (${apiCode}): ${apiMsg}`);
      }
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        throw new Error('Sparrow SMS request timed out after 10 seconds');
      }
      throw error instanceof Error
        ? error
        : new Error('Sparrow SMS delivery failed');
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
