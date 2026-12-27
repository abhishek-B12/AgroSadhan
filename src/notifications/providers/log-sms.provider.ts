import { Injectable, Logger, Optional } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { SmsProvider } from '../sms-provider';
import { DemoOutboxService } from '../demo-outbox.service';

/**
 * Development/test SMS provider appending dispatches to logs/sms.log in PHP portal format.
 */
@Injectable()
export class LogSmsProvider implements SmsProvider {
  private readonly logger = new Logger(LogSmsProvider.name);
  private readonly logDir = path.resolve(process.cwd(), 'logs');
  private readonly logFile = path.join(this.logDir, 'sms.log');

  constructor(
    @Optional() private readonly demoOutbox?: DemoOutboxService,
  ) {}

  private formatTimestamp(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  async send(to: string, text: string): Promise<void> {
    const cleanPhone = to.replace(/[^0-9]/g, '');
    const timestamp = this.formatTimestamp(new Date());
    const entry = `[${timestamp}] [SMS_DISPATCH] TO: ${cleanPhone} | MSG: ${text}\n`;

    await fs.mkdir(this.logDir, { recursive: true });
    await fs.appendFile(this.logFile, entry, 'utf8');

    if (process.env.DEMO_MODE === '1' && this.demoOutbox) {
      this.demoOutbox.recordSms(cleanPhone, text);
    }

    // Never log SMS text, OTP codes, or full message contents via Logger
    this.logger.log('Dispatched SMS entry to log file');
  }
}
