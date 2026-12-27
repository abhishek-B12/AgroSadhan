import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {
  ApplicationStatus,
  NotificationChannel,
  Prisma,
  Role,
  VerificationStatus,
} from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateWardDto } from './dto/update-ward.dto';
import { ReviewVerificationDto } from './dto/review-verification.dto';
import { AdminSetWardDto } from './dto/admin-set-ward.dto';
import { RevokeVerificationDto } from './dto/revoke-verification.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DocumentsService } from './documents.service';
import { NotificationsService } from '../notifications/notifications.service';

interface CancelledClaimSummary {
  applicationId: number;
  schemeId: number;
  schemeTitle: string;
  requestedUnits: number;
  reason: string;
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private prisma: PrismaService,
    private documentsService: DocumentsService,
    private notificationsService: NotificationsService,
    private jwtService: JwtService,
  ) {}

  /**
   * Fetch current user profile with complete geographic hierarchy (Ward -> Municipality -> District -> Province)
   */
  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        verificationStatus: true,
        isVerified: true,
        verificationNotes: true,
        verifiedAt: true,
        citizenshipNumber: true,
        officerPost: true,
        wardId: true,
        createdAt: true,
        updatedAt: true,
        ward: {
          select: {
            id: true,
            wardNumber: true,
            municipality: {
              select: {
                id: true,
                name: true,
                code: true,
                district: {
                  select: {
                    id: true,
                    name: true,
                    province: {
                      select: {
                        id: true,
                        name: true,
                        code: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        vendorProfile: true,
      },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }

    return user;
  }

  /**
   * Update profile fields (name, citizenship number)
   */
  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: dto.name ?? user.name,
        citizenshipNumber: dto.citizenshipNumber ?? user.citizenshipNumber,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        citizenshipNumber: true,
        officerPost: true,
        updatedAt: true,
      },
    });

    this.logger.log(`User profile updated: ${userId}`);
    return updated;
  }

  /**
   * Update user's residential Ward (updates geographic link)
   */
  async updateWard(userId: number, dto: UpdateWardDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }

    if (user.role === Role.OFFICER) {
      throw new ForbiddenException(
        'Officers cannot change their registered ward.',
      );
    }

    if (user.role === Role.FARMER || user.role === Role.VENDOR) {
      if (user.wardId !== null) {
        throw new ForbiddenException(
          'Ward changes need approval from your municipal office.',
        );
      }
    } else if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Access denied.');
    }

    const ward = await this.prisma.ward.findUnique({
      where: { id: dto.wardId },
      include: {
        municipality: true,
      },
    });

    if (!ward) {
      throw new BadRequestException(`Ward with ID ${dto.wardId} does not exist.`);
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: { wardId: dto.wardId },
      include: {
        ward: {
          include: {
            municipality: true,
          },
        },
      },
    });

    this.logger.log(
      `User ${userId} ward updated to Ward ${ward.wardNumber} in ${ward.municipality.name}`,
    );

    return {
      message: 'Ward updated successfully.',
      wardId: updatedUser.wardId,
      wardNumber: updatedUser.ward?.wardNumber,
      municipality: updatedUser.ward?.municipality.name,
    };
  }

  /**
   * Change current user's password, invalidate prior JWTs via passwordChangedAt, and issue fresh token
   */
  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }

    const matches = await bcrypt.compare(dto.currentPassword, user.password);
    if (!matches) {
      throw new UnauthorizedException('Invalid credentials provided.');
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);
    const changedAt = new Date();

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        passwordChangedAt: changedAt,
      },
    });

    await this.notificationsService.notify({
      userId: user.id,
      channels: [NotificationChannel.SMS],
      templateKey: 'password_changed',
      params: { name: user.name },
      destinations: { sms: user.phone },
      secret: false,
    });

    const accessToken = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      pwdAt: changedAt.getTime() + 1,
    });

    return {
      message: 'Password changed successfully.',
      accessToken,
    };
  }

  /**
   * Delete user account (requires current password confirmation)
   */
  async deleteAccount(userId: number, currentPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException(`User with ID ${userId} not found.`);
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      throw new UnauthorizedException('Invalid credentials provided.');
    }

    const storedNames =
      await this.documentsService.getStoredNamesForUser(userId);

    await this.prisma.user.delete({
      where: { id: userId },
    });

    await this.documentsService.unlinkStoredFiles(storedNames);

    this.logger.log(`User account deleted: ${userId} (${user.email})`);

    return {
      message: 'Account deleted successfully.',
    };
  }

  private async listVerificationsByStatus(
    actorId: number,
    status: VerificationStatus,
    requestedMunicipalityId?: number,
  ) {
    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
      include: { ward: true },
    });

    if (!actor || (actor.role !== Role.OFFICER && actor.role !== Role.ADMIN)) {
      throw new ForbiddenException('Access denied. Officer or Admin privileges required.');
    }

    if (actor.role === Role.OFFICER) {
      if (!actor.isVerified) {
        throw new ForbiddenException('Officer phone number is not verified');
      }
      if (!actor.ward) {
        throw new ForbiddenException('Officer profile has no registered ward');
      }
    }

    const scopedMunicipalityId =
      actor.role === Role.OFFICER
        ? actor.ward!.municipalityId
        : requestedMunicipalityId;

    const where: Prisma.UserWhereInput = {
      role: { in: [Role.FARMER, Role.VENDOR] },
      verificationStatus: status,
      ...(scopedMunicipalityId
        ? {
            ward: {
              municipalityId: scopedMunicipalityId,
            },
          }
        : {}),
    };

    return this.prisma.user.findMany({
      where,
      orderBy:
        status === VerificationStatus.REJECTED
          ? { verifiedAt: 'desc' }
          : { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        citizenshipNumber: true,
        verificationNotes: true,
        verifiedAt: true,
        createdAt: true,
        ward: {
          select: {
            id: true,
            wardNumber: true,
            municipality: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
        vendorProfile: true,
      },
    });
  }

  /**
   * List pending farmer/vendor document verifications scoped by municipal jurisdiction
   */
  async listPendingVerifications(
    actorId: number,
    requestedMunicipalityId?: number,
  ) {
    return this.listVerificationsByStatus(
      actorId,
      VerificationStatus.PENDING_VERIFICATION,
      requestedMunicipalityId,
    );
  }

  /**
   * List rejected farmer/vendor document verifications scoped by municipal jurisdiction
   */
  async listRejectedVerifications(
    actorId: number,
    requestedMunicipalityId?: number,
  ) {
    return this.listVerificationsByStatus(
      actorId,
      VerificationStatus.REJECTED,
      requestedMunicipalityId,
    );
  }

  /**
   * Approve or reject a farmer/vendor's municipal document verification
   */
  async reviewVerification(
    actorId: number,
    targetUserId: number,
    dto: ReviewVerificationDto,
  ) {
    const [actor, target] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: actorId },
        include: { ward: true },
      }),
      this.prisma.user.findUnique({
        where: { id: targetUserId },
        include: { ward: true },
      }),
    ]);

    if (!actor || (actor.role !== Role.OFFICER && actor.role !== Role.ADMIN)) {
      throw new ForbiddenException('Access denied. Officer or Admin privileges required.');
    }

    if (actor.role === Role.OFFICER) {
      if (!actor.isVerified) {
        throw new ForbiddenException('Officer phone number is not verified');
      }
      if (!actor.ward) {
        throw new ForbiddenException('Officer profile has no registered ward');
      }
    }

    if (!target) {
      throw new NotFoundException(`User with ID ${targetUserId} not found.`);
    }

    if (target.role !== Role.FARMER && target.role !== Role.VENDOR) {
      throw new ForbiddenException('Only FARMER or VENDOR accounts can be reviewed.');
    }

    if (!target.ward) {
      throw new BadRequestException('Target user has no registered ward');
    }

    if (
      actor.role === Role.OFFICER &&
      target.ward.municipalityId !== actor.ward!.municipalityId
    ) {
      throw new ForbiddenException('Officers act only within their own municipality');
    }

    if (!target.isVerified) {
      throw new BadRequestException('Phone number is not verified yet');
    }

    if (
      dto.status === VerificationStatus.REJECTED &&
      (!dto.notes || dto.notes.trim() === '')
    ) {
      throw new BadRequestException('Verification notes are required when rejecting an account.');
    }

    const reviewableStatuses: VerificationStatus[] = [
      VerificationStatus.PENDING_VERIFICATION,
      VerificationStatus.REJECTED,
    ];

    if (!reviewableStatuses.includes(target.verificationStatus)) {
      throw new BadRequestException('Account was already reviewed');
    }

    if (
      dto.status === VerificationStatus.VERIFIED &&
      (target.role === Role.FARMER || target.role === Role.VENDOR)
    ) {
      const hasDocs = await this.documentsService.hasRequiredDocuments(
        targetUserId,
        target.role,
      );
      if (!hasDocs) {
        throw new BadRequestException(
          'Required verification documents are missing',
        );
      }
    }

    const now = new Date();
    const { updated, cancelledClaimsList } = await this.prisma.$transaction(
      async (tx) => {
        const updateResult = await tx.user.updateMany({
          where: {
            id: targetUserId,
            verificationStatus: { in: reviewableStatuses },
          },
          data: {
            verificationStatus: dto.status,
            verificationNotes: dto.notes ?? null,
            verifiedAt: now,
          },
        });

        if (updateResult.count !== 1) {
          throw new BadRequestException('Account was already reviewed');
        }

        let cancelledList: CancelledClaimSummary[] = [];
        if (
          dto.status === VerificationStatus.REJECTED &&
          target.role === Role.FARMER
        ) {
          cancelledList = await this.cancelFarmerPendingClaimsInTx(
            tx,
            actorId,
            targetUserId,
            'Account verification was rejected by the municipal office',
          );
        }

        const updatedUser = await tx.user.findUnique({
          where: { id: targetUserId },
          select: {
            id: true,
            name: true,
            role: true,
            verificationStatus: true,
            verifiedAt: true,
          },
        });

        return { updated: updatedUser!, cancelledClaimsList: cancelledList };
      },
    );

    const cancelledClaims = cancelledClaimsList.length;

    if (dto.status === VerificationStatus.VERIFIED) {
      await this.notificationsService.notify({
        userId: targetUserId,
        channels: [NotificationChannel.SMS, NotificationChannel.IN_APP],
        templateKey: 'account_verified',
        params: { name: target.name, role: target.role },
        destinations: { sms: target.phone },
        secret: false,
      });
    } else if (dto.status === VerificationStatus.REJECTED) {
      await this.notificationsService.notify({
        userId: targetUserId,
        channels: [NotificationChannel.SMS, NotificationChannel.IN_APP],
        templateKey: 'account_rejected',
        params: { reason: dto.notes?.trim() ?? '' },
        destinations: { sms: target.phone },
        secret: false,
      });
    }

    await this.notifyCancelledClaims(targetUserId, cancelledClaimsList);

    this.logger.log(
      `Verification review by User ${actorId}: Target ${targetUserId} -> ${dto.status}; cancelled ${cancelledClaims} pending claims`,
    );

    return {
      ...updated,
      cancelledClaims,
    };
  }

  private async notifyCancelledClaims(
    farmerId: number,
    cancelledClaimsList: CancelledClaimSummary[],
  ): Promise<void> {
    for (const claim of cancelledClaimsList) {
      await this.notificationsService.notify({
        userId: farmerId,
        channels: [NotificationChannel.IN_APP],
        templateKey: 'claim_cancelled',
        params: {
          applicationId: claim.applicationId,
          schemeId: claim.schemeId,
          schemeTitle: claim.schemeTitle,
          requestedUnits: claim.requestedUnits,
          reason: claim.reason,
        },
        secret: false,
      });
    }
  }

  private async cancelFarmerPendingClaimsInTx(
    tx: Prisma.TransactionClient,
    actorId: number,
    farmerId: number,
    reason: string,
  ): Promise<CancelledClaimSummary[]> {
    const pendingApps = await tx.subsidyApplication.findMany({
      where: {
        farmerId,
        status: ApplicationStatus.PENDING,
      },
      select: {
        id: true,
        schemeId: true,
        requestedUnits: true,
        scheme: {
          select: { title: true },
        },
      },
    });

    const now = new Date();
    const cancelledSummaries: CancelledClaimSummary[] = [];
    for (const app of pendingApps) {
      const updatedApp = await tx.subsidyApplication.updateMany({
        where: {
          id: app.id,
          status: ApplicationStatus.PENDING,
        },
        data: {
          status: ApplicationStatus.REJECTED,
          rejectionReason: reason,
          remarks: reason,
          verifiedById: actorId,
          verifiedAt: now,
        },
      });

      if (updatedApp.count !== 1) {
        throw new BadRequestException(
          `Pending application ${app.id} was already processed.`,
        );
      }

      await tx.$executeRaw`
        UPDATE subsidy_schemes
        SET remainingQuota = LEAST(totalQuota, remainingQuota + ${app.requestedUnits})
        WHERE id = ${app.schemeId}
      `;

      cancelledSummaries.push({
        applicationId: app.id,
        schemeId: app.schemeId,
        schemeTitle: app.scheme.title,
        requestedUnits: app.requestedUnits,
        reason,
      });
    }

    return cancelledSummaries;
  }

  /**
   * Admin corrects a farmer/vendor ward and resets VERIFIED accounts for new municipal review
   */
  async adminSetWard(actorId: number, targetId: number, dto: AdminSetWardDto) {
    const [actor, target, ward] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: actorId } }),
      this.prisma.user.findUnique({
        where: { id: targetId },
        include: { ward: true },
      }),
      this.prisma.ward.findUnique({
        where: { id: dto.wardId },
        include: { municipality: true },
      }),
    ]);

    if (!actor || actor.role !== Role.ADMIN) {
      throw new ForbiddenException('Only administrators can reassign user wards.');
    }

    if (!target) {
      throw new NotFoundException(`User with ID ${targetId} not found.`);
    }

    if (target.role !== Role.FARMER && target.role !== Role.VENDOR) {
      throw new ForbiddenException('Only FARMER or VENDOR accounts can have wards reassigned.');
    }

    if (!ward) {
      throw new BadRequestException(`Ward with ID ${dto.wardId} does not exist.`);
    }

    const wasVerified = target.verificationStatus === VerificationStatus.VERIFIED;
    const locationChanged =
      target.wardId !== ward.id ||
      target.ward?.municipalityId !== ward.municipalityId;

    const { updated, cancelledClaimsList } = await this.prisma.$transaction(
      async (tx) => {
        const updatedUser = await tx.user.update({
          where: { id: targetId },
          data: {
            wardId: ward.id,
            ...(wasVerified
              ? {
                  verificationStatus: VerificationStatus.PENDING_VERIFICATION,
                  verifiedAt: null,
                }
              : {}),
          },
          select: {
            id: true,
            wardId: true,
            verificationStatus: true,
            ward: {
              select: {
                municipality: {
                  select: { name: true },
                },
              },
            },
          },
        });

        let cancelledList: CancelledClaimSummary[] = [];
        if (target.role === Role.FARMER && locationChanged) {
          cancelledList = await this.cancelFarmerPendingClaimsInTx(
            tx,
            actorId,
            targetId,
            'Registered ward changed. Reapply after the new municipality reviews your documents',
          );
        }

        return { updated: updatedUser, cancelledClaimsList: cancelledList };
      },
    );

    const cancelledClaims = cancelledClaimsList.length;
    const resolvedMunicipalityName =
      updated.ward?.municipality.name || ward.municipality.name;

    if (locationChanged) {
      await this.notificationsService.notify({
        userId: targetId,
        channels: [NotificationChannel.SMS, NotificationChannel.IN_APP],
        templateKey: 'ward_changed',
        params: {
          municipalityName: resolvedMunicipalityName,
          wardNumber: ward.wardNumber,
          resetToPending: wasVerified,
        },
        destinations: { sms: target.phone },
        secret: false,
      });
    }

    await this.notifyCancelledClaims(targetId, cancelledClaimsList);

    this.logger.log(
      `Admin ${actorId} changed ward of user ${targetId} to Ward ${ward.wardNumber} (${ward.municipality.name}); cancelled ${cancelledClaims} pending claims`,
    );

    return {
      id: updated.id,
      wardId: updated.wardId,
      municipality: resolvedMunicipalityName,
      verificationStatus: updated.verificationStatus,
      cancelledClaims,
    };
  }

  /**
   * Admin revokes municipal verification on a VERIFIED farmer/vendor account
   */
  async revokeVerification(
    actorId: number,
    targetId: number,
    dto: RevokeVerificationDto,
  ) {
    const [actor, target] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: actorId } }),
      this.prisma.user.findUnique({ where: { id: targetId } }),
    ]);

    if (!actor || actor.role !== Role.ADMIN) {
      throw new ForbiddenException('Only administrators can revoke verification.');
    }

    if (!target) {
      throw new NotFoundException(`User with ID ${targetId} not found.`);
    }

    if (target.role !== Role.FARMER && target.role !== Role.VENDOR) {
      throw new ForbiddenException('Only FARMER or VENDOR accounts can be revoked.');
    }

    if (!dto.reason || dto.reason.trim() === '') {
      throw new BadRequestException('Revocation reason is required.');
    }

    const now = new Date();
    const { updated, cancelledClaimsList } = await this.prisma.$transaction(
      async (tx) => {
        const result = await tx.user.updateMany({
          where: {
            id: targetId,
            verificationStatus: VerificationStatus.VERIFIED,
          },
          data: {
            verificationStatus: VerificationStatus.REJECTED,
            verificationNotes: dto.reason.trim(),
            verifiedAt: now,
          },
        });

        if (result.count !== 1) {
          throw new BadRequestException('Only verified accounts can be revoked');
        }

        let cancelledList: CancelledClaimSummary[] = [];
        if (target.role === Role.FARMER) {
          cancelledList = await this.cancelFarmerPendingClaimsInTx(
            tx,
            actorId,
            targetId,
            'Account verification was revoked by Central Admin',
          );
        }

        const updatedUser = await tx.user.findUnique({
          where: { id: targetId },
          select: {
            id: true,
            role: true,
            verificationStatus: true,
            verifiedAt: true,
          },
        });

        return { updated: updatedUser!, cancelledClaimsList: cancelledList };
      },
    );

    const cancelledClaims = cancelledClaimsList.length;

    await this.notificationsService.notify({
      userId: targetId,
      channels: [NotificationChannel.SMS, NotificationChannel.IN_APP],
      templateKey: 'account_revoked',
      params: { reason: dto.reason.trim() },
      destinations: { sms: target.phone },
      secret: false,
    });

    await this.notifyCancelledClaims(targetId, cancelledClaimsList);

    this.logger.log(
      `Admin ${actorId} revoked verification for user ${targetId}: ${dto.reason.trim()}; cancelled ${cancelledClaims} pending claims`,
    );

    return {
      id: updated.id,
      role: updated.role,
      status: updated.verificationStatus,
      verifiedAt: updated.verifiedAt,
      cancelledClaims,
    };
  }
}
