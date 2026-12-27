import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { NotificationChannel, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { UpdateVendorProfileDto } from './dto/update-vendor-profile.dto';

@Injectable()
export class VendorsService {
  private readonly logger = new Logger(VendorsService.name);

  constructor(
    private prisma: PrismaService,
    private notificationsService: NotificationsService,
  ) {}

  /**
   * Fetch vendor profile by user ID
   */
  async getProfile(userId: number) {
    const profile = await this.prisma.vendorProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            isVerified: true,
            ward: {
              include: {
                municipality: true,
              },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Vendor profile not found for this account.');
    }

    return profile;
  }

  /**
   * Update vendor profile
   */
  async updateProfile(userId: number, dto: UpdateVendorProfileDto) {
    const profile = await this.prisma.vendorProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            verificationStatus: true,
            isVerified: true,
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Vendor profile not found for this account.');
    }

    const nextBusinessName = dto.businessName?.trim() ?? profile.businessName;
    const nextPanNumber = dto.panNumber?.trim() ?? profile.panNumber;

    // Check PAN uniqueness if changing
    if (nextPanNumber !== profile.panNumber) {
      const existingPan = await this.prisma.vendorProfile.findUnique({
        where: { panNumber: nextPanNumber },
      });
      if (existingPan) {
        throw new ConflictException('Another vendor is already registered with this PAN number.');
      }
    }

    const nameChanged = nextBusinessName !== profile.businessName;
    const panChanged = nextPanNumber !== profile.panNumber;
    const identityChanged = nameChanged || panChanged;
    const triggerReReview =
      identityChanged &&
      profile.user.verificationStatus === VerificationStatus.VERIFIED;

    const changedLabel =
      nameChanged && panChanged
        ? 'business name and PAN'
        : panChanged
          ? 'PAN'
          : 'business name';
    const reReviewNote = `Re-review: ${changedLabel} changed on ${new Date().toISOString().slice(0, 10)}.`;

    const { updated, verificationStatus } = await this.prisma.$transaction(
      async (tx) => {
        const updatedProfile = await tx.vendorProfile.update({
          where: { userId },
          data: {
            businessName: nextBusinessName,
            panNumber: nextPanNumber,
            shopAddress: dto.shopAddress ?? profile.shopAddress,
            description: dto.description ?? profile.description,
          },
        });

        let nextStatus = profile.user.verificationStatus;
        if (triggerReReview) {
          await tx.user.update({
            where: { id: userId },
            data: {
              verificationStatus: VerificationStatus.PENDING_VERIFICATION,
              verificationNotes: reReviewNote,
              verifiedAt: null,
            },
          });
          nextStatus = VerificationStatus.PENDING_VERIFICATION;
        }

        return { updated: updatedProfile, verificationStatus: nextStatus };
      },
    );

    if (triggerReReview) {
      await this.notificationsService.notify({
        userId,
        channels: [NotificationChannel.IN_APP],
        templateKey: 'vendor_review_required',
        params: {
          businessName: nextBusinessName,
          panNumber: nextPanNumber,
        },
        secret: false,
      });
    }

    this.logger.log(
      `Vendor profile updated for user ${userId}${triggerReReview ? ' (sent back for review)' : ''}`,
    );
    return {
      ...updated,
      verificationStatus,
      reReviewTriggered: triggerReReview,
    };
  }

  /**
   * Get vendor dashboard overview metrics & inventory statistics
   */
  async getDashboard(userId: number) {
    const profile = await this.prisma.vendorProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Vendor profile not found for this account.');
    }

    // Total products listed
    const totalProducts = await this.prisma.product.count({
      where: { vendorProfileId: profile.id },
    });

    // In stock products
    const inStockProducts = await this.prisma.product.count({
      where: {
        vendorProfileId: profile.id,
        stockQuantity: { gt: 0 },
      },
    });

    // Out of stock
    const outOfStockProducts = await this.prisma.product.count({
      where: {
        vendorProfileId: profile.id,
        stockQuantity: { lte: 0 },
      },
    });

    // Low stock alerts (stock between 1 and 10)
    const lowStockItems = await this.prisma.product.findMany({
      where: {
        vendorProfileId: profile.id,
        stockQuantity: { gt: 0, lte: 10 },
      },
      select: {
        id: true,
        title: true,
        stockQuantity: true,
        price: true,
        unit: {
          select: { symbol: true },
        },
      },
    });

    // Category breakdown
    const categoryStats = await this.prisma.product.groupBy({
      by: ['categoryId'],
      where: { vendorProfileId: profile.id },
      _count: { id: true },
    });

    const categoryIds = categoryStats.map((c) => c.categoryId);
    const categories = await this.prisma.category.findMany({
      where: { id: { in: categoryIds } },
    });

    const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
    const categoriesSummary = categoryStats.map((c) => ({
      categoryId: c.categoryId,
      categoryName: categoryMap.get(c.categoryId) || 'Unknown',
      productCount: c._count.id,
    }));

    // Recent products
    const recentProducts = await this.prisma.product.findMany({
      where: { vendorProfileId: profile.id },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        category: { select: { name: true } },
        unit: { select: { symbol: true } },
      },
    });

    return {
      vendorProfile: {
        id: profile.id,
        businessName: profile.businessName,
        panNumber: profile.panNumber,
        shopAddress: profile.shopAddress,
      },
      stats: {
        totalProducts,
        inStockProducts,
        outOfStockProducts,
        lowStockAlertCount: lowStockItems.length,
      },
      lowStockItems,
      categoriesSummary,
      recentProducts,
    };
  }
}
