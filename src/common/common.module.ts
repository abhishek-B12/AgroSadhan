import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { MailerService } from './mailer/mailer.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { RolesGuard } from './guards/roles.guard';
import { LoggingInterceptor } from './interceptors/logging.interceptor';
import { TransformInterceptor } from './interceptors/transform.interceptor';
import { AllExceptionsFilter } from './filters/http-exception.filter';

@Module({
  imports: [PrismaModule, NotificationsModule],
  providers: [
    MailerService,
    RolesGuard,
    LoggingInterceptor,
    TransformInterceptor,
    AllExceptionsFilter,
  ],
  exports: [
    PrismaModule,
    NotificationsModule,
    MailerService,
    RolesGuard,
    LoggingInterceptor,
    TransformInterceptor,
    AllExceptionsFilter,
  ],
})
export class CommonModule {}
