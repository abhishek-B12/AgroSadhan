export const SMS_PROVIDER = 'SMS_PROVIDER';

/**
 * Transport interface for outbound SMS delivery drivers.
 */
export interface SmsProvider {
  send(to: string, text: string): Promise<void>;
}
