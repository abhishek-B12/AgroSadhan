import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { NotificationChannel, Prisma, Role, VerificationStatus, VerificationTokenType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { MailerService } from '../common/mailer/mailer.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateOfficerInviteDto } from './dto/create-officer-invite.dto';
import { RegisterOfficerDto } from './dto/register-officer.dto';

function hashInviteCode(code: string): string {
  return createHash('sha256')
    .update(code.trim().toUpperCase())
    .digest('hex');
}

@Injectable()
export class OfficersService {
  private readonly logger = new Logger(OfficersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private exposeDevOtp(): boolean {
    return process.env.NODE_ENV === 'test';
  }

  async createInvite(actorId: number, dto: CreateOfficerInviteDto) {
    const email = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }

    const municipality = await this.prisma.municipality.findUnique({
      where: { id: dto.municipalityId },
      select: { id: true, name: true },
    });
    if (!municipality) {
      throw new BadRequestException(
        `Municipality with ID ${dto.municipalityId} does not exist.`,
      );
    }

    const inviteCode = `MUN-${randomBytes(6).toString('hex').toUpperCase()}`;
    const codeHash = hashInviteCode(inviteCode);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const officerPost = dto.officerPost.trim();

    const invite = await this.prisma.$transaction(async (tx) => {
      await tx.officerInvite.updateMany({
        where: {
          email,
          municipalityId: municipality.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { expiresAt: now },
      });

      return tx.officerInvite.create({
        data: {
          email,
          municipalityId: municipality.id,
          officerPost,
          codeHash,
          expiresAt,
          createdById: actorId,
        },
      });
    });

    await this.mailer.sendOfficerInvite({
      email,
      municipalityName: municipality.name,
      officerPost,
      inviteCode,
      expiresAt: expiresAt.toISOString(),
      lang: 'en',
    });

    this.logger.log(
      `Admin ${actorId} created officer invite ${invite.id} for ${email} (${municipality.name})`,
    );

    return {
      id: invite.id,
      email: invite.email,
      municipality: municipality.name,
      expiresAt: invite.expiresAt,
      inviteCode,
    };
  }

  async listInvites() {
    const now = new Date();
    const invites = await this.prisma.officerInvite.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        officerPost: true,
        expiresAt: true,
        usedAt: true,
        createdAt: true,
        municipality: {
          select: {
            name: true,
          },
        },
      },
    });

    return invites.map((invite) => {
      let status: 'pending' | 'used' | 'expired';
      if (invite.usedAt !== null) {
        status = 'used';
      } else if (invite.expiresAt <= now) {
        status = 'expired';
      } else {
        status = 'pending';
      }

      return {
        id: invite.id,
        email: invite.email,
        municipality: invite.municipality.name,
        officerPost: invite.officerPost,
        status,
        expiresAt: invite.expiresAt,
        usedAt: invite.usedAt,
        createdAt: invite.createdAt,
      };
    });
  }

  async revokeInvite(inviteId: number) {
    const invite = await this.prisma.officerInvite.findUnique({
      where: { id: inviteId },
    });
    if (!invite) {
      throw new NotFoundException(
        `Officer invite with ID ${inviteId} not found.`,
      );
    }

    if (invite.usedAt !== null) {
      throw new BadRequestException('Invite was already used');
    }

    const updated = await this.prisma.officerInvite.update({
      where: { id: inviteId },
      data: { expiresAt: new Date() },
      select: {
        id: true,
        expiresAt: true,
      },
    });

    this.logger.log(`Admin revoked officer invite ${inviteId}`);

    return {
      message: 'Officer invite revoked successfully.',
      id: updated.id,
      expiresAt: updated.expiresAt,
    };
  }

  async listOfficers() {
    const officers = await this.prisma.user.findMany({
      where: { role: Role.OFFICER },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        officerPost: true,
        createdAt: true,
        ward: {
          select: {
            wardNumber: true,
            municipality: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    return officers.map((officer) => ({
      id: officer.id,
      name: officer.name,
      email: officer.email,
      phone: officer.phone,
      officerPost: officer.officerPost,
      wardNumber: officer.ward?.wardNumber ?? null,
      municipality: officer.ward?.municipality?.name ?? null,
      createdAt: officer.createdAt,
    }));
  }

  async registerOfficer(dto: RegisterOfficerDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const candidateHash = hashInviteCode(dto.inviteCode);

    const [invite, ward] = await Promise.all([
      this.prisma.officerInvite.findUnique({
        where: { codeHash: candidateHash },
      }),
      this.prisma.ward.findUnique({
        where: { id: dto.wardId },
        select: { id: true, municipalityId: true },
      }),
    ]);

    const candidateBuf = Buffer.from(candidateHash, 'utf8');
    const storedBuf = invite
      ? Buffer.from(invite.codeHash, 'utf8')
      : Buffer.alloc(64);
    const hashMatches =
      invite !== null &&
      candidateBuf.length === storedBuf.length &&
      timingSafeEqual(candidateBuf, storedBuf);

    const now = new Date();
    if (
      !invite ||
      !hashMatches ||
      invite.email.toLowerCase() !== normalizedEmail ||
      invite.usedAt !== null ||
      invite.expiresAt <= now ||
      !ward ||
      ward.municipalityId !== invite.municipalityId
    ) {
      throw new BadRequestException('Invalid or expired invite');
    }

    const [existingEmail, existingPhone] = await Promise.all([
      this.prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      }),
      this.prisma.user.findUnique({
        where: { phone: dto.phone },
        select: { id: true },
      }),
    ]);

    if (existingEmail) {
      throw new ConflictException(
        'An account with this email address already exists.',
      );
    }

    if (existingPhone) {
      throw new ConflictException(
        'An account with this phone number already exists.',
      );
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    let result: { user: { id: number; email: string; phone: string; role: Role }; otpCode: string };
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: dto.name,
            email: normalizedEmail,
            phone: dto.phone,
            password: hashedPassword,
            role: Role.OFFICER,
            verificationStatus: VerificationStatus.VERIFIED,
            isVerified: false,
            wardId: ward.id,
            officerPost: invite.officerPost,
          },
          select: {
            id: true,
            email: true,
            phone: true,
            role: true,
          },
        });

        const claimed = await tx.officerInvite.updateMany({
          where: {
            id: invite.id,
            usedAt: null,
          },
          data: {
            usedAt: new Date(),
            usedById: user.id,
          },
        });

        if (claimed.count !== 1) {
          throw new BadRequestException('Invalid or expired invite');
        }

        const otpCode = randomInt(100000, 1000000).toString();
        const tokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

        await tx.verificationToken.create({
          data: {
            token: otpCode,
            type: VerificationTokenType.PHONE_VERIFICATION,
            expiresAt: tokenExpiresAt,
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
        const latestInvite = await this.prisma.officerInvite.findUnique({
          where: { id: invite.id },
          select: { usedAt: true },
        });
        if (latestInvite?.usedAt !== null) {
          throw new BadRequestException('Invalid or expired invite');
        }
        throw new ConflictException(
          'An account with this email or phone number already exists.',
        );
      }
      throw error;
    }

    if (this.exposeDevOtp()) {
      this.logger.log(
        `Officer registered: ${result.user.email} (Role: ${result.user.role}) - OTP: ${result.otpCode}`,
      );
    } else {
      this.logger.log(
        `Officer registered: ${result.user.email} (Role: ${result.user.role})`,
      );
    }

    await this.notificationsService.notify({
      userId: result.user.id,
      channels: [NotificationChannel.SMS],
      templateKey: 'otp_phone_verification',
      params: { code: result.otpCode },
      destinations: { sms: result.user.phone },
      secret: true,
    });

    return {
      message:
        'Registration successful. Please verify your phone number with the OTP sent.',
      phone: result.user.phone,
      role: result.user.role,
      verificationRequired: true,
      ...(this.exposeDevOtp() ? { devOtpCode: result.otpCode } : {}),
    };
  }
}
