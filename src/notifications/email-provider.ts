export const EMAIL_PROVIDER = 'EMAIL_PROVIDER';

/**
 * Transport interface for outbound email delivery drivers.
 */
export interface EmailProvider {
  send(
    to: string,
    subject: string,
    text: string,
    from?: string,
  ): Promise<void>;
}
