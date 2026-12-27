import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../common/prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RequestOtpDto } from './dto/request-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'node:crypto';
import {
  NotificationChannel,
  Prisma,
  Role,
  VerificationStatus,
  VerificationTokenType,
} from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  'agrosadhan_dummy_timing_guard_1',
  10,
);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private notificationsService: NotificationsService,
  ) {}

  private exposeDevOtp(): boolean {
    return process.env.NODE_ENV === 'test';
  }

  private async handleWrongOtpAttempt(
    userId: number,
    type: VerificationTokenType,
    defaultMessage: string,
  ): Promise<never> {
    const now = new Date();
    const latestActive = await this.prisma.verificationToken.findFirst({
      where: {
        userId,
        type,
        isUsed: false,
        expiresAt: { gt: now },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    if (latestActive) {
      const nextAttempts = latestActive.attempts + 1;
      await this.prisma.verificationToken.update({
        where: { id: latestActive.id },
        data: {
          attempts: { increment: 1 },
          ...(nextAttempts >= 5 ? { isUsed: true } : {}),
        },
      });
    } else {
      await this.prisma.verificationToken.findFirst({
        where: {
          userId,
          type,
          expiresAt: { gt: now },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      });
    }

    throw new BadRequestException(defaultMessage);
  }

  /**
   * Register a new user (Public registration allows only FARMER or VENDOR)
   */
  async register(dto: RegisterDto) {
    const userRole = dto.role || Role.FARMER;
    if (userRole !== Role.FARMER && userRole !== Role.VENDOR) {
      throw new ForbiddenException(
        'Public registration allows only FARMER or VENDOR roles.',
      );
    }

    if (
      userRole === Role.VENDOR &&
      (!dto.businessName || !dto.panNumber || !dto.shopAddress)
    ) {
      throw new BadRequestException(
        'businessName, panNumber, and shopAddress are required for vendor registration.',
      );
    }

    // Validate Ward exists if provided before duplicate suppression / timing equalization
    if (dto.wardId) {
      const ward = await this.prisma.ward.findUnique({
        where: { id: dto.wardId },
      });
      if (!ward) {
        throw new BadRequestException(`Ward with ID ${dto.wardId} does not exist.`);
      }
    }

    const startedAtMs = performance.now();
    const registrationMessage =
      'Check your phone for a code. Already registered? Log in or reset your password.';
    const normalizedEmail = dto.email.trim().toLowerCase();

    const finishRegistrationResponse = async (
      isNewAccount: boolean,
      phone: string,
      otpCode?: string,
    ) => {
      await this.equalizeTiming(startedAtMs);
      return {
        message: registrationMessage,
        phone,
        role: userRole,
        verificationRequired: true,
        ...(isNewAccount && this.exposeDevOtp() && otpCode
          ? { devOtpCode: otpCode }
          : {}),
      };
    };

    const [existingEmail, existingPhone, existingPan] = await Promise.all([
      this.prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true, phone: true },
      }),
      this.prisma.user.findUnique({
        where: { phone: dto.phone },
        select: { id: true, phone: true },
      }),
      userRole === Role.VENDOR && dto.panNumber
        ? this.prisma.vendorProfile.findUnique({
            where: { panNumber: dto.panNumber },
            select: { id: true, userId: true },
          })
        : Promise.resolve(null),
    ]);

    if (existingEmail || existingPhone || existingPan) {
      await bcrypt.hash(dto.password, 10);
      if (existingPhone) {
        await this.notificationsService.notify({
          userId: existingPhone.id,
          channels: [NotificationChannel.SMS],
          templateKey: 'registration_attempt',
          destinations: { sms: existingPhone.phone },
          secret: false,
        });
      }
      return finishRegistrationResponse(false, dto.phone);
    }

    // Hash password outside transaction so duplicate and fresh paths match CPU work
    const hashedPassword = await bcrypt.hash(dto.password, 10);

    let newUser: {
      user: { id: number; email: string; phone: string; role: Role };
      otpCode: string;
    };

    try {
      newUser = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: dto.name,
            email: normalizedEmail,
            phone: dto.phone,
            password: hashedPassword,
            role: userRole,
            wardId: dto.wardId,
            citizenshipNumber: dto.citizenshipNumber,
            verificationStatus: VerificationStatus.PENDING_VERIFICATION,
            isVerified: false,
          },
          select: {
            id: true,
            email: true,
            phone: true,
            role: true,
          },
        });

        if (userRole === Role.VENDOR) {
          await tx.vendorProfile.create({
            data: {
              userId: user.id,
              businessName: dto.businessName!,
              panNumber: dto.panNumber!,
              shopAddress: dto.shopAddress!,
              description: dto.vendorDescription,
            },
          });
        }

        // Generate 6-digit OTP code for phone verification
        const otpCode = randomInt(100000, 1000000).toString();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

        await tx.verificationToken.create({
          data: {
            token: otpCode,
            type: VerificationTokenType.PHONE_VERIFICATION,
            expiresAt,
            userId: user.id,
          },
        });

        return { user, otpCode };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const racedPhoneOwner = await this.prisma.user.findUnique({
          where: { phone: dto.phone },
          select: { id: true, phone: true },
        });
        if (racedPhoneOwner) {
          await this.notificationsService.notify({
            userId: racedPhoneOwner.id,
            channels: [NotificationChannel.SMS],
            templateKey: 'registration_attempt',
            destinations: { sms: racedPhoneOwner.phone },
            secret: false,
          });
        }
        return finishRegistrationResponse(false, dto.phone);
      }
      throw error;
    }

    if (this.exposeDevOtp()) {
      this.logger.log(`User registered: ${newUser.user.email} (Role: ${newUser.user.role}) - OTP: ${newUser.otpCode}`);
    } else {
      this.logger.log(`User registered: ${newUser.user.email} (Role: ${newUser.user.role})`);
    }

    await this.notificationsService.notify({
      userId: newUser.user.id,
      channels: [NotificationChannel.SMS],
      templateKey: 'otp_phone_verification',
      params: { code: newUser.otpCode },
      destinations: { sms: newUser.user.phone },
      secret: true,
    });

    return finishRegistrationResponse(
      true,
      newUser.user.phone,
      newUser.otpCode,
    );
  }

  /**
   * User login with Email or Phone + Password
   */
  async login(dto: LoginDto) {
    const rawIdentifier = dto.identifier.trim();
    const identifier = rawIdentifier.includes('@')
      ? rawIdentifier.toLowerCase()
      : rawIdentifier;

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { phone: identifier }],
      },
      include: {
        vendorProfile: true,
        ward: {
          include: {
            municipality: {
              include: {
                district: {
                  include: {
                    province: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      await bcrypt.compare(dto.password, DUMMY_PASSWORD_HASH);
      throw new UnauthorizedException('Invalid credentials provided.');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials provided.');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      pwdAt: Date.now(),
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
        verificationStatus: user.verificationStatus,
        wardId: user.wardId,
        wardNumber: user.ward?.wardNumber || null,
        municipality: user.ward?.municipality
          ? {
              id: user.ward.municipality.id,
              name: user.ward.municipality.name,
              code: user.ward.municipality.code,
              district: user.ward.municipality.district.name,
              province: user.ward.municipality.district.province.name,
            }
          : null,
        vendorProfile: user.vendorProfile
          ? {
              id: user.vendorProfile.id,
              businessName: user.vendorProfile.businessName,
              panNumber: user.vendorProfile.panNumber,
              shopAddress: user.vendorProfile.shopAddress,
            }
          : null,
      },
    };
  }

  /**
   * Verify Phone OTP
   */
  async verifyOtp(dto: VerifyOtpDto) {
    const invalidMessage = 'Invalid or expired OTP token.';
    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    const targetUserId = user?.id ?? -1;
    const tokenRecord = await this.prisma.verificationToken.findFirst({
      where: {
        userId: targetUserId,
        token: dto.token,
        type: VerificationTokenType.PHONE_VERIFICATION,
        isUsed: false,
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!user || !tokenRecord) {
      await this.handleWrongOtpAttempt(
        targetUserId,
        VerificationTokenType.PHONE_VERIFICATION,
        invalidMessage,
      );
    }

    // Mark token used and mark phone verified in transaction
    await this.prisma.$transaction([
      this.prisma.verificationToken.update({
        where: { id: tokenRecord.id },
        data: { isUsed: true },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          isVerified: true,
        },
      }),
    ]);

    return {
      message: 'Phone number verified. Your account awaits municipal document review.',
      phone: user.phone,
      isVerified: true,
    };
  }

  private async equalizeTiming(startedAtMs: number): Promise<void> {
    const targetDurationMs = 300 + randomInt(0, 51);
    const elapsedMs = performance.now() - startedAtMs;
    const remainingMs = Math.ceil(targetDurationMs - elapsedMs);
    if (remainingMs > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, remainingMs));
    }
  }

  /**
   * Request new OTP for phone verification or password reset
   */
  async requestOtp(dto: RequestOtpDto) {
    const startedAtMs = performance.now();
    const responseMessage =
      'If an account exists for this phone number, a verification code has been dispatched.';

    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    if (!user) {
      await this.equalizeTiming(startedAtMs);
      return {
        message: responseMessage,
        phone: dto.phone,
      };
    }

    const tokenType = dto.type || VerificationTokenType.PHONE_VERIFICATION;
    const windowStart = new Date(Date.now() - 15 * 60 * 1000);
    const recentCount = await this.prisma.verificationToken.count({
      where: {
        userId: user.id,
        type: tokenType,
        createdAt: { gte: windowStart },
      },
    });

    if (recentCount >= 3) {
      await this.equalizeTiming(startedAtMs);
      return {
        message: responseMessage,
        phone: dto.phone,
      };
    }

    const otpCode = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.verificationToken.updateMany({
        where: {
          userId: user.id,
          type: tokenType,
          isUsed: false,
        },
        data: { isUsed: true },
      });

      await tx.verificationToken.create({
        data: {
          token: otpCode,
          type: tokenType,
          expiresAt,
          userId: user.id,
        },
      });
    });

    if (this.exposeDevOtp()) {
      this.logger.log(`Generated OTP for ${dto.phone} [Type: ${tokenType}]: ${otpCode}`);
    } else {
      this.logger.log(`Generated OTP for ${dto.phone} [Type: ${tokenType}]`);
    }

    const templateKey =
      tokenType === VerificationTokenType.PASSWORD_RESET
        ? 'otp_password_reset'
        : 'otp_phone_verification';

    await this.notificationsService.notify({
      userId: user.id,
      channels: [NotificationChannel.SMS],
      templateKey,
      params: { code: otpCode },
      destinations: { sms: user.phone },
      secret: true,
    });

    await this.equalizeTiming(startedAtMs);
    return {
      message: responseMessage,
      phone: dto.phone,
      ...(this.exposeDevOtp() ? { devOtpCode: otpCode } : {}),
    };
  }

  /**
   * Reset Password using OTP
   */
  async resetPassword(dto: ResetPasswordDto) {
    const invalidMessage = 'Invalid or expired password reset OTP.';
    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    const targetUserId = user?.id ?? -1;
    const tokenRecord = await this.prisma.verificationToken.findFirst({
      where: {
        userId: targetUserId,
        token: dto.token,
        type: VerificationTokenType.PASSWORD_RESET,
        isUsed: false,
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!user || !tokenRecord) {
      await this.handleWrongOtpAttempt(
        targetUserId,
        VerificationTokenType.PASSWORD_RESET,
        invalidMessage,
      );
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);
    const changedAt = new Date();

    await this.prisma.$transaction([
      this.prisma.verificationToken.update({
        where: { id: tokenRecord.id },
        data: { isUsed: true },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { password: hashedPassword, passwordChangedAt: changedAt },
      }),
    ]);

    await this.notificationsService.notify({
      userId: user.id,
      channels: [NotificationChannel.SMS],
      templateKey: 'password_changed',
      params: { name: user.name },
      destinations: { sms: user.phone },
      secret: false,
    });

    return {
      message: 'Password has been reset successfully. You can now login with your new password.',
    };
  }
}
