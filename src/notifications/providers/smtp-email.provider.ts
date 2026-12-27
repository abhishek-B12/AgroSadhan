import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { EmailProvider } from '../email-provider';

const SMTP_TIMEOUT_MS = 10_000;

/**
 * Production email provider backed by Nodemailer SMTP transport.
 */
@Injectable()
export class SmtpEmailProvider implements EmailProvider {
  private cachedConfigKey = '';
  private cachedTransporter: nodemailer.Transporter | null = null;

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

  private getTransporter(): nodemailer.Transporter {
    const host = process.env.SMTP_HOST?.trim() || '';
    const port = Number(process.env.SMTP_PORT || 587);
    const secure =
      process.env.SMTP_SECURE === 'true' || process.env.SMTP_SECURE === '1';
    const user = process.env.SMTP_USER?.trim() || '';
    const pass = process.env.SMTP_PASS || '';

    if (!host || !Number.isFinite(port) || port <= 0) {
      throw new Error('SMTP transport is not configured');
    }

    const configKey = `${host}:${port}:${secure}:${user}:${pass ? 'auth' : 'noauth'}`;
    if (this.cachedTransporter && this.cachedConfigKey === configKey) {
      return this.cachedTransporter;
    }

    this.cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure,
      ...(user ? { auth: { user, pass } } : {}),
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
    });
    this.cachedConfigKey = configKey;
    return this.cachedTransporter;
  }

  async send(
    to: string,
    subject: string,
    text: string,
    from?: string,
  ): Promise<void> {
    const transporter = this.getTransporter();
    const resolvedFrom = from?.trim() || this.resolveDefaultFrom();

    await transporter.sendMail({
      from: resolvedFrom,
      to,
      subject,
      text,
    });
  }
}
