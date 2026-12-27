import { Injectable, Logger, Optional } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as path from 'path';
import { EmailProvider } from '../email-provider';
import { DemoOutboxService } from '../demo-outbox.service';

/**
 * Development/test email provider appending dispatches to logs/mail.log in PHP portal format.
 */
@Injectable()
export class LogEmailProvider implements EmailProvider {
  private readonly logger = new Logger(LogEmailProvider.name);
  private readonly logDir = path.resolve(process.cwd(), 'logs');
  private readonly logFile = path.join(this.logDir, 'mail.log');

  constructor(
    @Optional() private readonly demoOutbox?: DemoOutboxService,
  ) {}

  private formatTimestamp(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  private resolveDefaultFrom(): string {
    if (process.env.MAIL_FROM_SUPPORT?.trim()) {
      return process.env.MAIL_FROM_SUPPORT.trim();
    }
    const senderName =
      process.env.MAILER_SENDER_NAME?.trim() || 'AgroSadhan Support';
    const senderEmail =
      process.env.MAILER_SENDER_EMAIL?.trim() || 'support@agrosadhan.gov.np';
    return `${senderName} <${senderEmail}>`;
  }

  async send(
    to: string,
    subject: string,
    text: string,
    from?: string,
  ): Promise<void> {
    const resolvedFrom = from?.trim() || this.resolveDefaultFrom();
    const timestamp = this.formatTimestamp(new Date());
    const entry = `[${timestamp}] [MAIL_DISPATCH] FROM: ${resolvedFrom} | TO: ${to} | SUBJECT: ${subject}\nBODY: \n${text}\n--------------------------------------------------\n`;

    await fs.mkdir(this.logDir, { recursive: true });
    await fs.appendFile(this.logFile, entry, 'utf8');

    if (process.env.DEMO_MODE === '1' && this.demoOutbox) {
      this.demoOutbox.recordEmail(to, text);
    }

    // Never log message body or secret invite codes
    this.logger.log(`Dispatched email log entry (${subject})`);
  }
}
