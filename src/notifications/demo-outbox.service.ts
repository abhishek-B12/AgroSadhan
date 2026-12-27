import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

export interface DemoOutboxEntry {
  destination: string;
  text: string;
  templateKey: string;
  createdAt: Date;
}

const MAX_SMS_ENTRIES = 200;
const MAX_EMAIL_ENTRIES = 50;
const RETURN_LIMIT = 20;

@Injectable()
export class DemoOutboxService {
  private readonly smsEntries: DemoOutboxEntry[] = [];
  private readonly emailEntries: DemoOutboxEntry[] = [];
  private readonly templateContext = new AsyncLocalStorage<string>();

  /**
   * Executes an async provider call with templateKey bound in AsyncLocalStorage.
   */
  runWithTemplateKey<T>(templateKey: string, task: () => Promise<T>): Promise<T> {
    return this.templateContext.run(templateKey, task);
  }

  getCurrentTemplateKey(): string | undefined {
    return this.templateContext.getStore();
  }

  private normalizePhone(raw: string): string {
    const digits = String(raw || '').replace(/[^0-9]/g, '');
    return digits || String(raw || '').trim();
  }

  private normalizeEmail(raw: string): string {
    return String(raw || '').trim().toLowerCase();
  }

  /**
   * Stores a simulated SMS dispatch in memory (retaining the latest 200 messages).
   */
  recordSms(destination: string, text: string, templateKey?: string): void {
    const entry: DemoOutboxEntry = {
      destination: this.normalizePhone(destination),
      text,
      templateKey: templateKey || this.getCurrentTemplateKey() || 'unknown',
      createdAt: new Date(),
    };
    this.smsEntries.unshift(entry);
    if (this.smsEntries.length > MAX_SMS_ENTRIES) {
      this.smsEntries.length = MAX_SMS_ENTRIES;
    }
  }

  /**
   * Stores a simulated email dispatch in memory (retaining the latest 50 messages).
   */
  recordEmail(destination: string, text: string, templateKey?: string): void {
    const entry: DemoOutboxEntry = {
      destination: this.normalizeEmail(destination),
      text,
      templateKey: templateKey || this.getCurrentTemplateKey() || 'unknown',
      createdAt: new Date(),
    };
    this.emailEntries.unshift(entry);
    if (this.emailEntries.length > MAX_EMAIL_ENTRIES) {
      this.emailEntries.length = MAX_EMAIL_ENTRIES;
    }
  }

  /**
   * Returns up to 20 newest simulated messages for the specified phone or email.
   */
  get(destination: string): DemoOutboxEntry[] {
    const trimmed = String(destination || '').trim();
    if (!trimmed) {
      return [];
    }

    if (trimmed.includes('@')) {
      const normalizedEmail = this.normalizeEmail(trimmed);
      return this.emailEntries
        .filter((entry) => entry.destination === normalizedEmail)
        .slice(0, RETURN_LIMIT);
    }

    const normalizedPhone = this.normalizePhone(trimmed);
    return this.smsEntries
      .filter((entry) => entry.destination === normalizedPhone)
      .slice(0, RETURN_LIMIT);
  }

  /**
   * Clears in-memory simulated messages (used by verification tests).
   */
  clear(): void {
    this.smsEntries.length = 0;
    this.emailEntries.length = 0;
  }
}
