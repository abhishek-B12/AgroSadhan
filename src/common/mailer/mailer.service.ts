import { Injectable } from '@nestjs/common';
import { NotificationChannel } from '@prisma/client';
import { NotificationsService } from '../../notifications/notifications.service';

@Injectable()
export class MailerService {
  constructor(private readonly notificationsService: NotificationsService) {}

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.notificationsService.deliverRawEmail(to, subject, body);
  }

  async sendOfficerInvite(params: {
    email: string;
    municipalityName: string;
    officerPost: string;
    inviteCode: string;
    expiresAt: string;
    lang?: string;
  }): Promise<void> {
    await this.notificationsService.notify({
      channels: [NotificationChannel.EMAIL],
      templateKey: 'officer_invite',
      params,
      destinations: { email: params.email },
      secret: true,
    });
  }
}
