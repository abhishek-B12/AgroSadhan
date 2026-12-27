import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateSchemeDto } from './dto/create-scheme.dto';
import { UpdateSchemeDto } from './dto/update-scheme.dto';
import { UpdateSchemeStatusDto } from './dto/update-scheme-status.dto';
import { ApplySubsidyDto } from './dto/apply-subsidy.dto';
import { ReviewApplicationDto } from './dto/review-application.dto';
import { QueryOfficerSchemesDto } from './dto/query-officer-schemes.dto';
import { QueryOfficerClaimsDto } from './dto/query-officer-claims.dto';
import {
  ApplicationStatus,
  DocumentType,
  NotificationChannel,
  Prisma,
  Role,
  SchemeStatus,
  VerificationStatus,
} from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class SubsidiesService {
  private readonly logger = new Logger(SubsidiesService.name);

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  /**
   * List subsidy schemes with optional filters
   */
  async getSchemes(
    municipalityId?: number,
    categoryId?: number,
    status?: SchemeStatus,
  ) {
    const where: Prisma.SubsidySchemeWhereInput = {};

    if (municipalityId) {
      where.municipalityId = municipalityId;
    }
    if (categoryId) {
      where.categoryId = categoryId;
    }
    if (status) {
      where.status = status;
    } else {
      where.status = SchemeStatus.ACTIVE;
    }

    return this.prisma.subsidyScheme.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        municipality: {
          select: {
            id: true,
            name: true,
            code: true,
            district: { select: { name: true } },
          },
        },
        ward: {
          select: {
            id: true,
            wardNumber: true,
          },
        },
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        unit: {
          select: {
            id: true,
            code: true,
            name: true,
            symbol: true,
          },
        },
        officer: {
          select: {
            id: true,
            name: true,
            officerPost: true,
          },
        },
      },
    });
  }

  /**
   * Get scheme by ID
   */
  async getSchemeById(id: number) {
    const scheme = await this.prisma.subsidyScheme.findUnique({
      where: { id },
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
        ward: true,
        category: true,
        unit: true,
        officer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            officerPost: true,
          },
        },
        _count: {
          select: { applications: true },
        },
      },
    });

    if (!scheme) {
      throw new NotFoundException(`Subsidy scheme with ID ${id} not found.`);
    }

    return scheme;
  }

  /**
   * Load OFFICER / ADMIN actor and enforce officer phone verification & ward assignment
   */
  private async loadOfficerOrAdmin(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { ward: true },
    });

    if (!user || (user.role !== Role.OFFICER && user.role !== Role.ADMIN)) {
      throw new ForbiddenException('Access denied. Officer privileges required.');
    }

    if (user.role === Role.OFFICER) {
      if (!user.isVerified) {
        throw new ForbiddenException('Officer phone number is not verified');
      }
      if (!user.ward) {
        throw new ForbiddenException('Officer profile has no registered ward.');
      }
    }

    return user;
  }

  /**
   * Resolve target municipality for OFFICER (always own municipality) or ADMIN
   */
  private async resolveOfficerMunicipalityId(
    userId: number,
    requestedMunicipalityId?: number,
  ): Promise<number> {
    const user = await this.loadOfficerOrAdmin(userId);

    if (user.role === Role.OFFICER) {
      return user.ward!.municipalityId;
    }

    if (requestedMunicipalityId !== undefined) {
      const municipality = await this.prisma.municipality.findUnique({
        where: { id: requestedMunicipalityId },
        select: { id: true },
      });
      if (!municipality) {
        throw new NotFoundException(
          `Municipality with ID ${requestedMunicipalityId} not found.`,
        );
      }
      return municipality.id;
    }

    if (user.ward) {
      return user.ward.municipalityId;
    }

    throw new BadRequestException(
      'municipalityId is required when administrator has no registered ward.',
    );
  }

  /**
   * Enforce municipal jurisdiction for OFFICER accounts (ADMIN acts everywhere)
   */
  private async assertOfficerScope(userId: number, municipalityId: number): Promise<void> {
    const user = await this.loadOfficerOrAdmin(userId);

    if (user.role === Role.ADMIN) {
      return;
    }

    if (user.ward!.municipalityId !== municipalityId) {
      throw new ForbiddenException('Officers act only within their own municipality.');
    }
  }

  /**
   * Create and publish a new subsidy scheme (Officer / Admin)
   */
  async createScheme(officerId: number, dto: CreateSchemeDto) {
    const officer = await this.prisma.user.findUnique({
      where: { id: officerId },
    });

    if (!officer || (officer.role !== Role.OFFICER && officer.role !== Role.ADMIN)) {
      throw new ForbiddenException('Only verified municipality officers or administrators can publish subsidy quotas.');
    }

    await this.assertOfficerScope(officerId, dto.municipalityId);

    // Verify Municipality exists
    const municipality = await this.prisma.municipality.findUnique({
      where: { id: dto.municipalityId },
    });
    if (!municipality) {
      throw new BadRequestException(`Municipality with ID ${dto.municipalityId} does not exist.`);
    }

    // Verify Ward if provided
    if (dto.wardId) {
      const ward = await this.prisma.ward.findUnique({
        where: { id: dto.wardId },
      });
      if (!ward || ward.municipalityId !== dto.municipalityId) {
        throw new BadRequestException(
          `Ward with ID ${dto.wardId} does not belong to municipality ${municipality.name}.`,
        );
      }
    }

    // Verify Category
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new BadRequestException(`Category with ID ${dto.categoryId} does not exist.`);
    }

    // Verify Measurement Unit
    const unit = await this.prisma.measurementUnit.findUnique({
      where: { id: dto.unitId },
    });
    if (!unit) {
      throw new BadRequestException(`Measurement unit with ID ${dto.unitId} does not exist.`);
    }

    const scheme = await this.prisma.subsidyScheme.create({
      data: {
        title: dto.title,
        description: dto.description,
        municipalityId: dto.municipalityId,
        wardId: dto.wardId,
        categoryId: dto.categoryId,
        unitId: dto.unitId,
        subsidyPercentage: new Prisma.Decimal(dto.subsidyPercentage),
        maxAmount: new Prisma.Decimal(dto.maxAmount),
        standardPrice: dto.standardPrice ? new Prisma.Decimal(dto.standardPrice) : null,
        totalQuota: dto.totalQuota,
        remainingQuota: dto.totalQuota, // Initial remaining equals total quota
        perFarmerLimit: dto.perFarmerLimit ?? 1,
        fiscalYear: dto.fiscalYear,
        deadline: new Date(dto.deadline),
        status: dto.status ?? SchemeStatus.ACTIVE,
        officerId,
      },
      include: {
        municipality: true,
        ward: true,
        category: true,
        unit: true,
      },
    });

    this.logger.log(`Officer ${officerId} published scheme: ${scheme.title} (ID: ${scheme.id}) with quota ${dto.totalQuota}`);
    return scheme;
  }

  /**
   * Edit a subsidy scheme (rate, cap, price, ward, category, unit locked once applications exist)
   */
  async updateScheme(userId: number, id: number, dto: UpdateSchemeDto) {
    const existing = await this.prisma.subsidyScheme.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`Scheme with ID ${id} not found.`);
    }

    await this.assertOfficerScope(userId, existing.municipalityId);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM subsidy_schemes WHERE id = ${id} FOR UPDATE`;
      const scheme = await tx.subsidyScheme.findUnique({
        where: { id },
        include: { _count: { select: { applications: true } } },
      });
      if (!scheme) {
        throw new NotFoundException(`Scheme with ID ${id} not found.`);
      }

      const hasApplications = scheme._count.applications > 0;
      const errors: Record<string, string[]> = {};
      const data: Prisma.SubsidySchemeUpdateInput = {};

      if (dto.title !== undefined) data.title = dto.title.trim();
      if (dto.description !== undefined) data.description = dto.description.trim();

      if (dto.deadline !== undefined) {
        const parsed = new Date(dto.deadline);
        const todayStart = new Date();
        todayStart.setUTCHours(0, 0, 0, 0);
        if (Number.isNaN(parsed.getTime()) || parsed < todayStart) {
          errors.deadline = ['Deadline must be today or a future date.'];
        } else {
          data.deadline = parsed;
        }
      }

      if (dto.perFarmerLimit !== undefined) {
        data.perFarmerLimit = dto.perFarmerLimit;
      }

      if (dto.totalQuota !== undefined) {
        const claimedUnits = scheme.totalQuota - scheme.remainingQuota;
        if (dto.totalQuota < claimedUnits) {
          errors.totalQuota = [
            `Total quota cannot be below already claimed units (${claimedUnits}).`,
          ];
        } else {
          const delta = dto.totalQuota - scheme.totalQuota;
          data.totalQuota = dto.totalQuota;
          data.remainingQuota = Math.max(0, scheme.remainingQuota + delta);
        }
      }

      const checkLocked = (changed: boolean, field: string) => {
        if (changed && hasApplications) {
          errors[field] = [`${field} cannot be changed after applications exist.`];
          return true;
        }
        return false;
      };

      if (dto.subsidyPercentage !== undefined) {
        const changed = Number(dto.subsidyPercentage) !== Number(scheme.subsidyPercentage);
        if (!checkLocked(changed, 'subsidyPercentage') && changed) {
          data.subsidyPercentage = new Prisma.Decimal(dto.subsidyPercentage);
        }
      }
      if (dto.maxAmount !== undefined) {
        const changed = Number(dto.maxAmount) !== Number(scheme.maxAmount);
        if (!checkLocked(changed, 'maxAmount') && changed) {
          data.maxAmount = new Prisma.Decimal(dto.maxAmount);
        }
      }
      if (dto.standardPrice !== undefined) {
        const nextVal = dto.standardPrice === null ? null : Number(dto.standardPrice);
        const curVal = scheme.standardPrice === null ? null : Number(scheme.standardPrice);
        const changed = nextVal !== curVal;
        if (!checkLocked(changed, 'standardPrice') && changed) {
          data.standardPrice = nextVal === null ? null : new Prisma.Decimal(nextVal);
        }
      }
      if (dto.wardId !== undefined) {
        const changed = (dto.wardId ?? null) !== (scheme.wardId ?? null);
        if (!checkLocked(changed, 'wardId') && changed) {
          if (dto.wardId === null) {
            data.ward = { disconnect: true };
          } else {
            const ward = await tx.ward.findUnique({ where: { id: dto.wardId } });
            if (!ward || ward.municipalityId !== scheme.municipalityId) {
              errors.wardId = ['Ward does not belong to this municipality.'];
            } else {
              data.ward = { connect: { id: dto.wardId } };
            }
          }
        }
      }
      if (dto.categoryId !== undefined) {
        const changed = dto.categoryId !== scheme.categoryId;
        if (!checkLocked(changed, 'categoryId') && changed) {
          const cat = await tx.category.findUnique({ where: { id: dto.categoryId } });
          if (!cat) errors.categoryId = ['Category does not exist.'];
          else data.category = { connect: { id: dto.categoryId } };
        }
      }
      if (dto.unitId !== undefined) {
        const changed = dto.unitId !== scheme.unitId;
        if (!checkLocked(changed, 'unitId') && changed) {
          const unit = await tx.measurementUnit.findUnique({ where: { id: dto.unitId } });
          if (!unit) errors.unitId = ['Measurement unit does not exist.'];
          else data.unit = { connect: { id: dto.unitId } };
        }
      }

      if (Object.keys(errors).length > 0) {
        throw new BadRequestException({
          message: 'Scheme update validation failed.',
          errors,
        });
      }

      return tx.subsidyScheme.update({
        where: { id },
        data,
        include: {
          municipality: true,
          ward: true,
          category: true,
          unit: true,
          _count: { select: { applications: true } },
        },
      });
    });

    this.logger.log(`Scheme ${id} updated by user ${userId}`);
    return updated;
  }

  /**
   * Update scheme status (ACTIVE, CLOSED, DRAFT)
   */
  async updateSchemeStatus(userId: number, id: number, dto: UpdateSchemeStatusDto) {
    const scheme = await this.prisma.subsidyScheme.findUnique({ where: { id } });
    if (!scheme) {
      throw new NotFoundException(`Scheme with ID ${id} not found.`);
    }

    await this.assertOfficerScope(userId, scheme.municipalityId);

    const updated = await this.prisma.subsidyScheme.update({
      where: { id },
      data: { status: dto.status },
    });

    this.logger.log(`Scheme ${id} status updated to ${dto.status}`);
    return updated;
  }

  /**
   * Farmer applies for a government subsidy scheme
   * 
   * CRITICAL BUSINESS LOGIC:
   * 1. Block subsidy applications when a farmer selects a municipality different from the registered municipality of the farmer.
   * 2. Execute subsidy application submissions inside a Prisma database transaction to decrement remaining scheme quota safely.
   * 3. Prevent claims when remaining quota reaches zero.
   */
  async applyForSubsidy(farmerId: number, dto: ApplySubsidyDto) {
    // 1. Fetch Farmer and verify residency
    const farmer = await this.prisma.user.findUnique({
      where: { id: farmerId },
      include: {
        ward: {
          include: {
            municipality: true,
          },
        },
      },
    });

    if (!farmer) {
      throw new NotFoundException('Farmer account not found.');
    }

    if (farmer.role !== Role.FARMER) {
      throw new ForbiddenException('Only registered Farmers can apply for government subsidies.');
    }

    if (farmer.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ForbiddenException('Farmer account awaits municipal document verification');
    }

    if (!farmer.ward || !farmer.ward.municipality) {
      throw new BadRequestException(
        'Incomplete residency profile. You must register your residential Ward and Municipality before applying for municipal subsidies.',
      );
    }

    // 2. Fetch target scheme
    const scheme = await this.prisma.subsidyScheme.findUnique({
      where: { id: dto.schemeId },
      include: {
        municipality: true,
        ward: true,
      },
    });

    if (!scheme) {
      throw new NotFoundException(`Subsidy scheme with ID ${dto.schemeId} not found.`);
    }

    if (scheme.status !== SchemeStatus.ACTIVE) {
      throw new BadRequestException(`This subsidy scheme is currently ${scheme.status.toLowerCase()} and not accepting applications.`);
    }

    if (new Date() > new Date(scheme.deadline)) {
      throw new BadRequestException('The application deadline for this municipal subsidy scheme has passed.');
    }

    // 3. ENFORCE STRICT MUNICIPALITY RESIDENCY MATCH
    const farmerMunicipalityId = farmer.ward.municipalityId;
    const farmerMunicipalityName = farmer.ward.municipality.name;
    const schemeMunicipalityId = scheme.municipalityId;
    const schemeMunicipalityName = scheme.municipality.name;

    if (farmerMunicipalityId !== schemeMunicipalityId) {
      this.logger.warn(
        `Disqualified application attempt: Farmer ${farmer.id} registered under ${farmerMunicipalityName} attempted applying to ${schemeMunicipalityName}`,
      );
      throw new ForbiddenException(
        `Residency Restriction: You are registered in ${farmerMunicipalityName}. You cannot apply for subsidies provided by ${schemeMunicipalityName}.`,
      );
    }

    // Enforce optional Ward boundary restriction
    if (scheme.wardId !== null && scheme.wardId !== farmer.wardId) {
      throw new ForbiddenException(
        `Ward Boundary Restriction: This subsidy program is exclusively reserved for farmers residing in Ward ${scheme.ward?.wardNumber} of ${schemeMunicipalityName}. You are registered in Ward ${farmer.ward.wardNumber}.`,
      );
    }

    const requestedUnits = dto.requestedUnits || 1;

    // Validate per-farmer limit
    if (requestedUnits > scheme.perFarmerLimit) {
      throw new BadRequestException(
        `Requested quota (${requestedUnits}) exceeds the per-farmer limit of ${scheme.perFarmerLimit} units for this program.`,
      );
    }

    // 4. ATOMIC DATABASE TRANSACTION FOR CONCURRENCY-SAFE QUOTA DECREMENT
    const result = await this.prisma.$transaction(async (tx) => {
      // Serialize concurrent claims by the same farmer before summing existing claims
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${farmer.id} FOR UPDATE`;

      // Check if farmer has already applied for this scheme and hit limit
      const existingApplications = await tx.subsidyApplication.findMany({
        where: {
          schemeId: scheme.id,
          farmerId: farmer.id,
          status: { in: [ApplicationStatus.PENDING, ApplicationStatus.APPROVED] },
        },
      });

      const alreadyClaimedUnits = existingApplications.reduce(
        (sum, app) => sum + app.requestedUnits,
        0,
      );

      if (alreadyClaimedUnits + requestedUnits > scheme.perFarmerLimit) {
        throw new BadRequestException(
          `You have already applied for ${alreadyClaimedUnits} units. Maximum allowed per farmer is ${scheme.perFarmerLimit}.`,
        );
      }

      const [citizenshipDocRow, landCertificateDocRow] = await Promise.all([
        tx.userDocument.findUnique({ where: { id: dto.citizenshipDocId } }),
        tx.userDocument.findUnique({ where: { id: dto.landCertificateDocId } }),
      ]);

      if (
        !citizenshipDocRow ||
        citizenshipDocRow.userId !== farmer.id ||
        citizenshipDocRow.type !== DocumentType.CITIZENSHIP ||
        !landCertificateDocRow ||
        landCertificateDocRow.userId !== farmer.id ||
        landCertificateDocRow.type !== DocumentType.LAND_CERTIFICATE
      ) {
        throw new BadRequestException(
          'Document does not belong to your account or has the wrong type',
        );
      }

      // Safely decrement remaining scheme quota with conditional write
      const decrementResult = await tx.subsidyScheme.updateMany({
        where: {
          id: scheme.id,
          remainingQuota: {
            gte: requestedUnits,
          },
        },
        data: {
          remainingQuota: {
            decrement: requestedUnits,
          },
        },
      });

      if (decrementResult.count === 0) {
        const currentScheme = await tx.subsidyScheme.findUnique({
          where: { id: scheme.id },
        });

        if (!currentScheme) {
          throw new NotFoundException('Scheme not found inside transaction.');
        }

        if (currentScheme.remainingQuota <= 0) {
          throw new BadRequestException(
            'Quota Exhausted: All allotted quotas for this municipal subsidy program have been claimed.',
          );
        }

        throw new BadRequestException(
          `Insufficient remaining quota units. Currently available: ${currentScheme.remainingQuota}, requested: ${requestedUnits}.`,
        );
      }

      const updatedScheme = await tx.subsidyScheme.findUnique({
        where: { id: scheme.id },
      });

      if (!updatedScheme) {
        throw new NotFoundException('Scheme not found inside transaction.');
      }

      // Insert Subsidy Application record
      const application = await tx.subsidyApplication.create({
        data: {
          schemeId: scheme.id,
          farmerId: farmer.id,
          requestedUnits,
          citizenshipDocId: citizenshipDocRow.id,
          landCertificateDocId: landCertificateDocRow.id,
          citizenshipDoc: citizenshipDocRow.originalName,
          landCertificateDoc: landCertificateDocRow.originalName,
          landArea: dto.landArea,
          status: ApplicationStatus.PENDING,
          remarks: dto.remarks,
        },
        include: {
          scheme: {
            include: {
              municipality: true,
              category: true,
              unit: true,
            },
          },
          farmer: {
            select: {
              id: true,
              name: true,
              phone: true,
              citizenshipNumber: true,
            },
          },
        },
      });

      this.logger.log(
        `Application ${application.id} submitted by Farmer ${farmer.id} for Scheme ${scheme.id}. Decremented quota by ${requestedUnits}. New remaining: ${updatedScheme.remainingQuota}`,
      );

      return {
        message: 'Subsidy application submitted successfully.',
        application,
        remainingSchemeQuota: updatedScheme.remainingQuota,
      };
    });

    // Notify every verified OFFICER of the scheme municipality (in-app only; never blocks claim)
    try {
      const officers = await this.prisma.user.findMany({
        where: {
          role: Role.OFFICER,
          isVerified: true,
          ward: { municipalityId: scheme.municipalityId },
        },
        select: { id: true },
      });
      for (const officer of officers) {
        await this.notificationsService.notify({
          userId: officer.id,
          channels: [NotificationChannel.IN_APP],
          templateKey: 'claim_submitted',
          params: {
            applicationId: result.application.id,
            schemeId: scheme.id,
            schemeTitle: scheme.title,
          },
          secret: false,
        });
      }
    } catch (error) {
      this.logger.warn(
        `Failed to notify municipality officers for claim ${result.application.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return result;
  }

  /**
   * Get applications submitted by current farmer
   */
  async getMyApplications(farmerId: number) {
    return this.prisma.subsidyApplication.findMany({
      where: { farmerId },
      orderBy: { appliedDate: 'desc' },
      include: {
        scheme: {
          include: {
            municipality: true,
            category: true,
            unit: true,
          },
        },
      },
    });
  }

  /**
   * Officer views all applications for a scheme
   */
  async getSchemeApplications(officerId: number, schemeId: number) {
    const scheme = await this.prisma.subsidyScheme.findUnique({
      where: { id: schemeId },
    });

    if (!scheme) {
      throw new NotFoundException(`Subsidy scheme with ID ${schemeId} not found.`);
    }

    await this.assertOfficerScope(officerId, scheme.municipalityId);

    return this.prisma.subsidyApplication.findMany({
      where: { schemeId },
      orderBy: { appliedDate: 'desc' },
      include: {
        farmer: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            citizenshipNumber: true,
            ward: {
              select: {
                id: true,
                wardNumber: true,
                municipality: {
                  select: { name: true },
                },
              },
            },
          },
        },
        verifiedBy: {
          select: {
            id: true,
            name: true,
            officerPost: true,
          },
        },
      },
    });
  }

  /**
   * Review and Approve / Reject a subsidy application
   * If rejected, the decremented quota is restored back to the scheme!
   */
  async reviewApplication(
    officerId: number,
    applicationId: number,
    dto: ReviewApplicationDto,
  ) {
    const application = await this.prisma.subsidyApplication.findUnique({
      where: { id: applicationId },
      include: { scheme: true },
    });

    if (!application) {
      throw new NotFoundException(`Application with ID ${applicationId} not found.`);
    }

    await this.assertOfficerScope(officerId, application.scheme.municipalityId);

    if (dto.status === ApplicationStatus.PENDING) {
      throw new BadRequestException('Review status must be APPROVED or REJECTED.');
    }

    if (dto.status === ApplicationStatus.REJECTED && (!dto.rejectionReason || dto.rejectionReason.trim() === '')) {
      throw new BadRequestException('Rejection reason is required when rejecting an application.');
    }

    if (application.status !== ApplicationStatus.PENDING) {
      throw new BadRequestException(`Application is already processed with status: ${application.status}`);
    }

    const updatedApp = await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.subsidyApplication.updateMany({
        where: {
          id: applicationId,
          status: ApplicationStatus.PENDING,
        },
        data: {
          status: dto.status,
          rejectionReason: dto.rejectionReason,
          remarks: dto.remarks ?? application.remarks,
          verifiedById: officerId,
          verifiedAt: new Date(),
        },
      });

      if (updateResult.count !== 1) {
        throw new BadRequestException('Application is already processed.');
      }

      // If application is REJECTED, restore quota to scheme without exceeding totalQuota
      if (dto.status === ApplicationStatus.REJECTED) {
        await tx.$executeRaw`
          UPDATE subsidy_schemes
          SET remainingQuota = LEAST(totalQuota, remainingQuota + ${application.requestedUnits})
          WHERE id = ${application.schemeId}
        `;
      }

      const hydratedApp = await tx.subsidyApplication.findUnique({
        where: { id: applicationId },
        include: {
          scheme: true,
          farmer: {
            select: { id: true, name: true, phone: true },
          },
        },
      });

      this.logger.log(
        `Application ${applicationId} reviewed by Officer ${officerId} -> Status: ${dto.status}`,
      );

      return hydratedApp!;
    });

    if (dto.status === ApplicationStatus.APPROVED) {
      const appliedYear = new Date(updatedApp.appliedDate).getFullYear();
      const voucherCode = `AG-SUB-${appliedYear}-${String(updatedApp.id).padStart(5, '0')}`;
      await this.notificationsService.notify({
        userId: updatedApp.farmerId,
        channels: [NotificationChannel.SMS, NotificationChannel.IN_APP],
        templateKey: 'claim_approved',
        params: {
          applicationId: updatedApp.id,
          schemeId: updatedApp.schemeId,
          schemeTitle: updatedApp.scheme.title,
          requestedUnits: updatedApp.requestedUnits,
          voucherCode,
        },
        destinations: { sms: updatedApp.farmer.phone },
        secret: false,
      });
    } else if (dto.status === ApplicationStatus.REJECTED) {
      await this.notificationsService.notify({
        userId: updatedApp.farmerId,
        channels: [NotificationChannel.SMS, NotificationChannel.IN_APP],
        templateKey: 'claim_rejected',
        params: {
          applicationId: updatedApp.id,
          schemeId: updatedApp.schemeId,
          schemeTitle: updatedApp.scheme.title,
          reason: updatedApp.rejectionReason ?? dto.rejectionReason ?? '',
        },
        destinations: { sms: updatedApp.farmer.phone },
        secret: false,
      });
    }

    return updatedApp;
  }

  private async loadVoucherApplication(applicationId: number) {
    return this.prisma.subsidyApplication.findUnique({
      where: { id: applicationId },
      include: {
        farmer: {
          select: {
            id: true,
            name: true,
            phone: true,
            citizenshipNumber: true,
            ward: {
              select: {
                wardNumber: true,
                municipality: {
                  select: { name: true },
                },
              },
            },
          },
        },
        scheme: {
          include: {
            category: { select: { name: true } },
            unit: { select: { symbol: true } },
          },
        },
        verifiedBy: {
          select: {
            name: true,
            officerPost: true,
          },
        },
        collectedBy: {
          select: {
            name: true,
            officerPost: true,
          },
        },
      },
    });
  }

  private buildVoucherPayload(
    application: NonNullable<Awaited<ReturnType<SubsidiesService['loadVoucherApplication']>>>,
  ) {
    const round2 = (v: number) => Math.round(v * 100) / 100;
    const appliedYear = new Date(application.appliedDate).getFullYear();
    const voucherCode = `AG-SUB-${appliedYear}-${String(application.id).padStart(5, '0')}`;
    const subsidyPercentage = Number(application.scheme.subsidyPercentage);

    let standardPrice: number | null = null;
    let grantPerUnit: number | null = null;
    let farmerPayPerUnit: number | null = null;
    let totalGrant: number | null = null;
    let totalFarmerPay: number | null = null;

    if (application.scheme.standardPrice !== null) {
      standardPrice = round2(Number(application.scheme.standardPrice));
      const maxAmount = Number(application.scheme.maxAmount);
      grantPerUnit = round2(
        Math.min(standardPrice * (subsidyPercentage / 100), maxAmount),
      );
      farmerPayPerUnit = round2(Math.max(0, standardPrice - grantPerUnit));
      totalGrant = round2(grantPerUnit * application.requestedUnits);
      totalFarmerPay = round2(farmerPayPerUnit * application.requestedUnits);
    }

    return {
      applicationId: application.id,
      voucherCode,
      farmerName: application.farmer.name,
      farmerPhone: application.farmer.phone,
      citizenshipNumber: application.farmer.citizenshipNumber,
      wardNumber: application.farmer.ward?.wardNumber ?? null,
      municipalityName: application.farmer.ward?.municipality?.name ?? null,
      schemeTitle: application.scheme.title,
      fiscalYear: application.scheme.fiscalYear,
      categoryName: application.scheme.category.name,
      unitSymbol: application.scheme.unit.symbol,
      requestedUnits: application.requestedUnits,
      standardPrice,
      subsidyPercentage,
      grantPerUnit,
      farmerPayPerUnit,
      totalGrant,
      totalFarmerPay,
      approvedAt: application.verifiedAt,
      approvingOfficerName: application.verifiedBy?.name ?? null,
      approvingOfficerPost: application.verifiedBy?.officerPost ?? null,
      collected: Boolean(application.collectedAt),
      collectedAt: application.collectedAt,
      collectedByName: application.collectedBy?.name ?? null,
      collectedByPost: application.collectedBy?.officerPost ?? null,
    };
  }

  /**
   * Mark an approved claim voucher as collected (once only)
   */
  async collectVoucher(actorId: number, applicationId: number) {
    const application = await this.loadVoucherApplication(applicationId);
    if (!application) {
      throw new NotFoundException(`Application with ID ${applicationId} not found.`);
    }

    await this.assertOfficerScope(actorId, application.scheme.municipalityId);

    if (application.status !== ApplicationStatus.APPROVED) {
      throw new BadRequestException('Only approved claims can be marked as collected.');
    }

    if (application.collectedAt) {
      const byName = application.collectedBy?.name || 'an officer';
      const dateStr = application.collectedAt.toISOString().slice(0, 10);
      throw new ConflictException(
        `Voucher was already marked as collected by ${byName} on ${dateStr}.`,
      );
    }

    const now = new Date();
    const updateRes = await this.prisma.subsidyApplication.updateMany({
      where: {
        id: applicationId,
        status: ApplicationStatus.APPROVED,
        collectedAt: null,
      },
      data: {
        collectedAt: now,
        collectedById: actorId,
      },
    });

    if (updateRes.count !== 1) {
      const fresh = await this.loadVoucherApplication(applicationId);
      const byName = fresh?.collectedBy?.name || 'an officer';
      const dateStr = fresh?.collectedAt ? fresh.collectedAt.toISOString().slice(0, 10) : '';
      throw new ConflictException(
        `Voucher was already marked as collected by ${byName} on ${dateStr}.`,
      );
    }

    const hydrated = await this.loadVoucherApplication(applicationId);
    const payload = this.buildVoucherPayload(hydrated!);

    await this.notificationsService.notify({
      userId: application.farmerId,
      channels: [NotificationChannel.IN_APP],
      templateKey: 'voucher_collected',
      params: {
        applicationId: application.id,
        schemeId: application.schemeId,
        schemeTitle: application.scheme.title,
        voucherCode: payload.voucherCode,
      },
      secret: false,
    });

    this.logger.log(`Voucher ${payload.voucherCode} marked collected by User ${actorId}`);
    return payload;
  }

  /**
   * Generate printable voucher data for an approved claim
   */
  async getApplicationVoucher(actorId: number, applicationId: number) {
    const [actor, application] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: actorId },
        select: { id: true, role: true },
      }),
      this.loadVoucherApplication(applicationId),
    ]);

    if (!actor) {
      throw new ForbiddenException('Access denied.');
    }

    if (!application) {
      throw new NotFoundException(`Application with ID ${applicationId} not found.`);
    }

    if (actor.role === Role.FARMER) {
      if (application.farmerId !== actorId) {
        throw new ForbiddenException('You do not have permission to view this voucher.');
      }
    } else if (actor.role === Role.OFFICER || actor.role === Role.ADMIN) {
      await this.assertOfficerScope(actorId, application.scheme.municipalityId);
    } else {
      throw new ForbiddenException('Access denied.');
    }

    if (application.status !== ApplicationStatus.APPROVED) {
      throw new BadRequestException('Voucher exists only for approved claims');
    }

    return this.buildVoucherPayload(application);
  }

  /**
   * Look up printable voucher data by AG-SUB-YYYY-NNNNN code (Officer / Admin)
   */
  async getVoucherByCode(actorId: number, code: string) {
    const match = /^AG-SUB-(\d{4})-(\d{5})$/.exec((code || '').trim());
    if (!match) {
      throw new NotFoundException('Voucher not found.');
    }

    const expectedYear = parseInt(match[1], 10);
    const applicationId = parseInt(match[2], 10);

    const application = await this.loadVoucherApplication(applicationId);
    if (!application) {
      throw new NotFoundException('Voucher not found.');
    }

    await this.assertOfficerScope(actorId, application.scheme.municipalityId);

    if (new Date(application.appliedDate).getFullYear() !== expectedYear) {
      throw new NotFoundException('Voucher not found.');
    }

    if (application.status !== ApplicationStatus.APPROVED) {
      throw new BadRequestException('Voucher exists only for approved claims');
    }

    return this.buildVoucherPayload(application);
  }

  /**
   * Officer console summary KPIs scoped to resolved municipality
   */
  async getOfficerDashboard(actorId: number, requestedMunicipalityId?: number) {
    const municipalityId = await this.resolveOfficerMunicipalityId(
      actorId,
      requestedMunicipalityId,
    );

    const [
      activeSchemeAgg,
      pendingClaims,
      approvedClaims,
      rejectedClaims,
      pendingVerifications,
    ] = await Promise.all([
      this.prisma.subsidyScheme.aggregate({
        where: {
          municipalityId,
          status: SchemeStatus.ACTIVE,
        },
        _count: { id: true },
        _sum: {
          totalQuota: true,
          remainingQuota: true,
        },
      }),
      this.prisma.subsidyApplication.count({
        where: {
          scheme: { municipalityId },
          status: ApplicationStatus.PENDING,
        },
      }),
      this.prisma.subsidyApplication.count({
        where: {
          scheme: { municipalityId },
          status: ApplicationStatus.APPROVED,
        },
      }),
      this.prisma.subsidyApplication.count({
        where: {
          scheme: { municipalityId },
          status: ApplicationStatus.REJECTED,
        },
      }),
      this.prisma.user.count({
        where: {
          role: { in: [Role.FARMER, Role.VENDOR] },
          verificationStatus: VerificationStatus.PENDING_VERIFICATION,
          ward: { municipalityId },
        },
      }),
    ]);

    return {
      municipalityId,
      activeSchemes: activeSchemeAgg._count.id,
      totalQuotaOfActiveSchemes: activeSchemeAgg._sum.totalQuota ?? 0,
      remainingQuotaOfActiveSchemes: activeSchemeAgg._sum.remainingQuota ?? 0,
      pendingClaims,
      approvedClaims,
      rejectedClaims,
      pendingVerifications,
    };
  }

  /**
   * Officer scheme list with pending claims count, status filter, and pagination
   */
  async getOfficerSchemes(actorId: number, query: QueryOfficerSchemesDto) {
    const municipalityId = await this.resolveOfficerMunicipalityId(
      actorId,
      query.municipalityId,
    );
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const skip = (page - 1) * limit;

    const where: Prisma.SubsidySchemeWhereInput = {
      municipalityId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [total, schemes] = await Promise.all([
      this.prisma.subsidyScheme.count({ where }),
      this.prisma.subsidyScheme.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          status: true,
          totalQuota: true,
          remainingQuota: true,
          perFarmerLimit: true,
          subsidyPercentage: true,
          maxAmount: true,
          standardPrice: true,
          fiscalYear: true,
          deadline: true,
          ward: {
            select: { wardNumber: true },
          },
          category: {
            select: { id: true, name: true, slug: true },
          },
          unit: {
            select: { id: true, code: true, symbol: true },
          },
          _count: {
            select: {
              applications: {
                where: { status: ApplicationStatus.PENDING },
              },
            },
          },
        },
      }),
    ]);

    return {
      items: schemes.map((s) => ({
        id: s.id,
        title: s.title,
        status: s.status,
        totalQuota: s.totalQuota,
        remainingQuota: s.remainingQuota,
        perFarmerLimit: s.perFarmerLimit,
        subsidyPercentage: s.subsidyPercentage,
        maxAmount: s.maxAmount,
        standardPrice: s.standardPrice,
        fiscalYear: s.fiscalYear,
        deadline: s.deadline,
        wardNumber: s.ward?.wardNumber ?? null,
        category: s.category,
        unit: s.unit,
        pendingClaimsCount: s._count.applications,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Officer claims queue scoped to municipality; sorts pending first then newest
   */
  async getOfficerClaims(actorId: number, query: QueryOfficerClaimsDto) {
    const municipalityId = await this.resolveOfficerMunicipalityId(
      actorId,
      query.municipalityId,
    );
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const skip = (page - 1) * limit;

    const statusMap: Record<string, ApplicationStatus> = {
      pending: ApplicationStatus.PENDING,
      approved: ApplicationStatus.APPROVED,
      rejected: ApplicationStatus.REJECTED,
    };
    const statusFilter =
      query.status && query.status !== 'all'
        ? statusMap[query.status]
        : undefined;
    const trimmedSearch = query.search?.trim() || '';

    const where: Prisma.SubsidyApplicationWhereInput = {
      scheme: { municipalityId },
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(query.schemeId ? { schemeId: query.schemeId } : {}),
      ...(trimmedSearch
        ? {
            farmer: {
              name: { contains: trimmedSearch },
            },
          }
        : {}),
    };

    const conditions: Prisma.Sql[] = [
      Prisma.sql`s.municipalityId = ${municipalityId}`,
    ];
    if (statusFilter) {
      conditions.push(Prisma.sql`a.status = ${statusFilter}`);
    }
    if (query.schemeId) {
      conditions.push(Prisma.sql`a.schemeId = ${query.schemeId}`);
    }
    if (trimmedSearch) {
      const pattern = `%${trimmedSearch}%`;
      conditions.push(Prisma.sql`f.name LIKE ${pattern}`);
    }
    const whereSql = Prisma.join(conditions, ' AND ');

    const [total, rawIds] = await Promise.all([
      this.prisma.subsidyApplication.count({ where }),
      this.prisma.$queryRaw<Array<{ id: number }>>`
        SELECT a.id
        FROM subsidy_applications a
        INNER JOIN subsidy_schemes s ON s.id = a.schemeId
        INNER JOIN users f ON f.id = a.farmerId
        WHERE ${whereSql}
        ORDER BY (a.status = 'PENDING') DESC, a.appliedDate DESC, a.id DESC
        LIMIT ${limit} OFFSET ${skip}
      `,
    ]);

    if (rawIds.length === 0) {
      return {
        items: [],
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    }

    const orderedIds = rawIds.map((r) => Number(r.id));
    const rows = await this.prisma.subsidyApplication.findMany({
      where: { id: { in: orderedIds } },
      select: {
        id: true,
        schemeId: true,
        requestedUnits: true,
        status: true,
        appliedDate: true,
        verifiedAt: true,
        citizenshipDocId: true,
        landCertificateDocId: true,
        landArea: true,
        farmer: {
          select: {
            id: true,
            name: true,
            phone: true,
            citizenshipNumber: true,
          },
        },
        scheme: {
          select: {
            title: true,
          },
        },
      },
    });

    const rowMap = new Map(rows.map((r) => [r.id, r]));
    const items = orderedIds
      .map((id) => rowMap.get(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((app) => ({
        id: app.id,
        farmerId: app.farmer.id,
        farmerName: app.farmer.name,
        farmerPhone: app.farmer.phone,
        citizenshipNumber: app.farmer.citizenshipNumber,
        schemeId: app.schemeId,
        schemeTitle: app.scheme.title,
        requestedUnits: app.requestedUnits,
        status: app.status,
        appliedDate: app.appliedDate,
        verifiedAt: app.verifiedAt,
        citizenshipDocId: app.citizenshipDocId,
        landCertificateDocId: app.landCertificateDocId,
        landArea: app.landArea,
      }));

    return {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
