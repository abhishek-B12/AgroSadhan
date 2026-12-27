import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Inject,
  Logger,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { QueryAdminProductsDto } from './dto/query-admin-products.dto';
import { FlagProductDto } from './dto/flag-product.dto';
import { Prisma, NotificationChannel, SchemeStatus, VerificationStatus } from '@prisma/client';
import { ProductImagesService } from './product-images.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private prisma: PrismaService,
    @Inject(forwardRef(() => ProductImagesService))
    private productImagesService: ProductImagesService,
    private notificationsService: NotificationsService,
  ) {}

  /**
   * Browse commercial marketplace products with multi-parameter filtering:
   * - Category (ID or Slug)
   * - Price range (minPrice, maxPrice)
   * - Search keyword (title, description)
   * - Location (Ward, Municipality) via vendor residence
   */
  async findAll(query: QueryProductsDto) {
    const {
      search,
      categoryId,
      categorySlug,
      minPrice,
      maxPrice,
      wardId,
      municipalityId,
      subsidyAvailable,
      page = 1,
      limit = 12,
    } = query;

    const where: Prisma.ProductWhereInput = {
      isFlagged: false,
    };

    // Keyword search
    if (search && search.trim() !== '') {
      where.OR = [
        { title: { contains: search.trim() } },
        { description: { contains: search.trim() } },
      ];
    }

    // Category filter
    if (categoryId) {
      where.categoryId = categoryId;
    } else if (categorySlug) {
      where.category = { slug: categorySlug };
    }

    // Live municipal subsidy filter merged via AND
    if (subsidyAvailable) {
      const liveSchemes = await this.prisma.subsidyScheme.findMany({
        where: {
          status: SchemeStatus.ACTIVE,
          deadline: { gte: new Date() },
          remainingQuota: { gt: 0 },
          ...(municipalityId ? { municipalityId } : {}),
        },
        select: { categoryId: true },
        distinct: ['categoryId'],
      });
      const liveCategoryIds = liveSchemes.map((s) => s.categoryId);
      const andConditions: Prisma.ProductWhereInput[] = [];
      if (where.AND) {
        andConditions.push(...(Array.isArray(where.AND) ? where.AND : [where.AND]));
      }
      andConditions.push({ categoryId: { in: liveCategoryIds } });
      where.AND = andConditions;
    }

    // Price range filter
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) {
        where.price.gte = new Prisma.Decimal(minPrice);
      }
      if (maxPrice !== undefined) {
        where.price.lte = new Prisma.Decimal(maxPrice);
      }
    }

    // Vendor verification + geographic location filters merged via AND so neither overwrites the other
    const userFilters: Prisma.UserWhereInput[] = [
      { verificationStatus: VerificationStatus.VERIFIED },
    ];
    if (wardId) {
      userFilters.push({ wardId });
    }
    if (municipalityId) {
      userFilters.push({
        ward: {
          municipalityId,
        },
      });
    }

    where.vendorProfile = {
      user: {
        AND: userFilters,
      },
    };

    const skip = (page - 1) * limit;

    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          category: {
            select: { id: true, name: true, slug: true },
          },
          unit: {
            select: { id: true, code: true, name: true, symbol: true },
          },
          vendorProfile: {
            select: {
              id: true,
              businessName: true,
              shopAddress: true,
              user: {
                select: {
                  id: true,
                  name: true,
                  phone: true,
                  ward: {
                    select: {
                      id: true,
                      wardNumber: true,
                      municipality: {
                        select: { id: true, name: true, code: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      items: products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * List authenticated vendor's own products including flagged listings
   */
  async findMine(userId: number, query: QueryProductsDto) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        user: { select: { verificationStatus: true } },
      },
    });

    if (!vendorProfile) {
      throw new ForbiddenException('Vendor profile not found.');
    }

    const hiddenFromBuyers =
      vendorProfile.user.verificationStatus !== VerificationStatus.VERIFIED;

    const { page = 1, limit = 12, search } = query;
    const where: Prisma.ProductWhereInput = {
      vendorProfileId: vendorProfile.id,
      ...(search && search.trim() !== ''
        ? {
            OR: [
              { title: { contains: search.trim() } },
              { description: { contains: search.trim() } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * limit;

    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          vendorProfileId: true,
          categoryId: true,
          unitId: true,
          title: true,
          description: true,
          price: true,
          discountPercent: true,
          stockQuantity: true,
          imageUrl: true,
          isFlagged: true,
          flagReason: true,
          flaggedAt: true,
          createdAt: true,
          updatedAt: true,
          category: {
            select: { id: true, name: true, slug: true },
          },
          unit: {
            select: { id: true, code: true, name: true, symbol: true },
          },
        },
      }),
    ]);

    return {
      items: products.map((p) => ({ ...p, hiddenFromBuyers })),
      hiddenFromBuyers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get single commercial product details
   */
  async findOne(id: number) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        unit: true,
        vendorProfile: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                phone: true,
                verificationStatus: true,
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
            },
          },
        },
      },
    });

    if (
      !product ||
      product.isFlagged ||
      product.vendorProfile?.user?.verificationStatus !==
        VerificationStatus.VERIFIED
    ) {
      throw new NotFoundException(`Product with ID ${id} not found.`);
    }

    return product;
  }

  /**
   * Compute per-municipality and ward-scope estimated subsidy grants for a visible product.
   * When wardId is provided, restricts results to schemes covering the whole municipality or that exact ward.
   */
  async getSubsidyEstimates(id: number, wardId?: number) {
    const product = await this.findOne(id);
    const rawPrice = Number(product.price);
    const discountPercent = Number(product.discountPercent ?? 0);
    const sellingPrice =
      Math.round(rawPrice * (1 - discountPercent / 100) * 100) / 100;

    let wardFilter: Prisma.SubsidySchemeWhereInput = {};
    if (wardId !== undefined) {
      const ward = await this.prisma.ward.findUnique({
        where: { id: wardId },
        select: { id: true, municipalityId: true },
      });
      if (!ward) {
        return {
          sellingPrice,
          estimates: [],
        };
      }
      wardFilter = {
        municipalityId: ward.municipalityId,
        OR: [{ wardId: null }, { wardId: ward.id }],
      };
    }

    const liveSchemes = await this.prisma.subsidyScheme.findMany({
      where: {
        status: SchemeStatus.ACTIVE,
        deadline: { gte: new Date() },
        remainingQuota: { gt: 0 },
        categoryId: product.categoryId,
        ...wardFilter,
      },
      orderBy: [
        { subsidyPercentage: 'desc' },
        { maxAmount: 'desc' },
        { id: 'desc' },
      ],
      include: {
        municipality: {
          select: {
            id: true,
            name: true,
          },
        },
        ward: {
          select: {
            wardNumber: true,
          },
        },
      },
    });

    const seenScopes = new Set<string>();
    const estimates = [];

    for (const scheme of liveSchemes) {
      const wardNumber = scheme.ward?.wardNumber ?? null;
      const scopeKey = `${scheme.municipalityId}:${wardNumber ?? 'null'}`;
      if (seenScopes.has(scopeKey)) {
        continue;
      }
      seenScopes.add(scopeKey);

      const subsidyPercentage = Number(scheme.subsidyPercentage);
      const maxAmount = Number(scheme.maxAmount);
      const estimatedGrant =
        Math.round(
          Math.min(sellingPrice * (subsidyPercentage / 100), maxAmount) * 100,
        ) / 100;
      const estimatedFarmerPrice =
        Math.round(Math.max(0, sellingPrice - estimatedGrant) * 100) / 100;

      estimates.push({
        schemeId: scheme.id,
        title: scheme.title,
        municipalityId: scheme.municipalityId,
        municipalityName: scheme.municipality.name,
        wardNumber,
        subsidyPercentage,
        maxAmount,
        remainingQuota: scheme.remainingQuota,
        deadline: scheme.deadline,
        estimatedGrant,
        estimatedFarmerPrice,
        isEstimate: true,
      });
    }

    return {
      sellingPrice,
      estimates,
    };
  }

  async getVerifiedVendorProfile(
    userId: number,
    notFoundMessage: string,
  ) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({
      where: { userId },
      include: {
        user: true,
      },
    });

    if (!vendorProfile) {
      throw new ForbiddenException(notFoundMessage);
    }

    if (vendorProfile.user.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ForbiddenException('Vendor account awaits municipal document verification');
    }

    return vendorProfile;
  }

  /**
   * Create new commercial product (Vendor only)
   */
  async create(userId: number, dto: CreateProductDto) {
    const vendorProfile = await this.getVerifiedVendorProfile(
      userId,
      'Only registered vendors with an active profile can list commercial products.',
    );

    // Validate Category
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new BadRequestException(`Category with ID ${dto.categoryId} does not exist.`);
    }

    // Validate Measurement Unit
    const unit = await this.prisma.measurementUnit.findUnique({
      where: { id: dto.unitId },
    });
    if (!unit) {
      throw new BadRequestException(`Measurement unit with ID ${dto.unitId} does not exist.`);
    }

    const product = await this.prisma.product.create({
      data: {
        vendorProfileId: vendorProfile.id,
        categoryId: dto.categoryId,
        unitId: dto.unitId,
        title: dto.title,
        description: dto.description,
        price: new Prisma.Decimal(dto.price),
        discountPercent: new Prisma.Decimal(dto.discountPercent ?? 0),
        stockQuantity: dto.stockQuantity,
      },
      include: {
        category: true,
        unit: true,
      },
    });

    this.logger.log(`Vendor ${vendorProfile.id} listed product: ${product.title} (ID: ${product.id})`);
    return product;
  }

  /**
   * Update commercial product (Vendor only - must own product; preserves flag fields)
   */
  async update(userId: number, id: number, dto: UpdateProductDto) {
    const vendorProfile = await this.getVerifiedVendorProfile(
      userId,
      'Vendor profile not found.',
    );

    const product = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found.`);
    }

    if (product.vendorProfileId !== vendorProfile.id) {
      throw new ForbiddenException('You do not have permission to modify this product.');
    }

    // Validate Category if changing
    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new BadRequestException(`Category with ID ${dto.categoryId} does not exist.`);
      }
    }

    // Validate Unit if changing
    if (dto.unitId) {
      const unit = await this.prisma.measurementUnit.findUnique({
        where: { id: dto.unitId },
      });
      if (!unit) {
        throw new BadRequestException(`Measurement unit with ID ${dto.unitId} does not exist.`);
      }
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        title: dto.title ?? product.title,
        description: dto.description ?? product.description,
        categoryId: dto.categoryId ?? product.categoryId,
        unitId: dto.unitId ?? product.unitId,
        price: dto.price !== undefined ? new Prisma.Decimal(dto.price) : product.price,
        discountPercent:
          dto.discountPercent !== undefined
            ? new Prisma.Decimal(dto.discountPercent)
            : product.discountPercent,
        stockQuantity: dto.stockQuantity ?? product.stockQuantity,
      },
      include: {
        category: true,
        unit: true,
      },
    });

    this.logger.log(`Vendor ${vendorProfile.id} updated product ${id}`);
    return updated;
  }

  /**
   * Delete commercial product (Vendor only - must own product)
   */
  async remove(userId: number, id: number) {
    const vendorProfile = await this.getVerifiedVendorProfile(
      userId,
      'Vendor profile not found.',
    );

    const product = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found.`);
    }

    if (product.vendorProfileId !== vendorProfile.id) {
      throw new ForbiddenException('You do not have permission to delete this product.');
    }

    await this.prisma.product.delete({
      where: { id },
    });

    await this.productImagesService.unlinkImageByUrl(product.imageUrl);

    this.logger.log(`Vendor ${vendorProfile.id} deleted product ${id}`);
    return {
      message: 'Product deleted successfully.',
    };
  }

  /**
   * Admin moderation listing across all/flagged/active products
   */
  async adminFindAll(query: QueryAdminProductsDto) {
    const {
      status = 'all',
      search,
      vendorUserId,
      page = 1,
      limit = 12,
    } = query;

    const where: Prisma.ProductWhereInput = {};

    if (status === 'flagged') {
      where.isFlagged = true;
    } else if (status === 'active') {
      where.isFlagged = false;
    }

    if (search && search.trim() !== '') {
      where.OR = [
        { title: { contains: search.trim() } },
        { description: { contains: search.trim() } },
      ];
    }

    if (vendorUserId) {
      where.vendorProfile = {
        userId: vendorUserId,
      };
    }

    const skip = (page - 1) * limit;

    const [total, items] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          title: true,
          description: true,
          price: true,
          discountPercent: true,
          stockQuantity: true,
          imageUrl: true,
          isFlagged: true,
          flagReason: true,
          flaggedAt: true,
          flaggedById: true,
          createdAt: true,
          updatedAt: true,
          category: {
            select: { id: true, name: true, slug: true },
          },
          unit: {
            select: { id: true, code: true, name: true, symbol: true },
          },
          vendorProfile: {
            select: {
              id: true,
              userId: true,
              businessName: true,
            },
          },
          flaggedBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
    ]);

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

  async adminFlagProduct(adminId: number, id: number, dto: FlagProductDto) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        isFlagged: true,
        vendorProfile: {
          select: {
            user: {
              select: { id: true, phone: true },
            },
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found.`);
    }

    if (product.isFlagged) {
      throw new BadRequestException('Product is already flagged');
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        isFlagged: true,
        flagReason: dto.reason,
        flaggedAt: new Date(),
        flaggedById: adminId,
      },
      select: {
        id: true,
        isFlagged: true,
        flagReason: true,
        flaggedAt: true,
        flaggedById: true,
      },
    });

    await this.notificationsService.notify({
      userId: product.vendorProfile.user.id,
      channels: [NotificationChannel.SMS, NotificationChannel.IN_APP],
      templateKey: 'product_flagged',
      params: {
        productId: product.id,
        productTitle: product.title,
        reason: dto.reason,
      },
      destinations: { sms: product.vendorProfile.user.phone },
      secret: false,
    });

    this.logger.log(`Admin ${adminId} flagged product ${id}`);
    return updated;
  }

  async adminUnflagProduct(adminId: number, id: number) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        isFlagged: true,
        vendorProfile: {
          select: {
            user: {
              select: { id: true, phone: true },
            },
          },
        },
      },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found.`);
    }

    if (!product.isFlagged) {
      throw new BadRequestException('Product is not flagged');
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        isFlagged: false,
        flagReason: null,
        flaggedAt: null,
        flaggedById: null,
      },
      select: {
        id: true,
        isFlagged: true,
        flagReason: true,
        flaggedAt: true,
        flaggedById: true,
      },
    });

    await this.notificationsService.notify({
      userId: product.vendorProfile.user.id,
      channels: [NotificationChannel.SMS, NotificationChannel.IN_APP],
      templateKey: 'product_unflagged',
      params: {
        productId: product.id,
        productTitle: product.title,
      },
      destinations: { sms: product.vendorProfile.user.phone },
      secret: false,
    });

    this.logger.log(`Admin ${adminId} unflagged product ${id}`);
    return updated;
  }

  async adminRemoveProduct(adminId: number, id: number) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, imageUrl: true },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${id} not found.`);
    }

    await this.prisma.product.delete({
      where: { id },
    });

    await this.productImagesService.unlinkImageByUrl(product.imageUrl);

    this.logger.log(`Admin ${adminId} removed product ${id}`);
    return {
      message: 'Product removed successfully.',
      id,
    };
  }

  async adminRemoveVendorFlaggedProducts(adminId: number, vendorUserId: number) {
    const vendorProfile = await this.prisma.vendorProfile.findUnique({
      where: { userId: vendorUserId },
      select: { id: true },
    });

    if (!vendorProfile) {
      throw new NotFoundException(
        `Vendor profile for user ${vendorUserId} not found.`,
      );
    }

    const { deletedCount, deletedIds, imageUrls } =
      await this.prisma.$transaction(async (tx) => {
        const flagged = await tx.product.findMany({
          where: {
            vendorProfileId: vendorProfile.id,
            isFlagged: true,
          },
          select: {
            id: true,
            imageUrl: true,
          },
        });

        if (flagged.length === 0) {
          return { deletedCount: 0, deletedIds: [] as number[], imageUrls: [] as (string | null)[] };
        }

        const ids = flagged.map((p) => p.id);
        const res = await tx.product.deleteMany({
          where: {
            id: { in: ids },
            vendorProfileId: vendorProfile.id,
            isFlagged: true,
          },
        });

        return {
          deletedCount: res.count,
          deletedIds: ids,
          imageUrls: flagged.map((p) => p.imageUrl),
        };
      });

    for (const url of imageUrls) {
      await this.productImagesService.unlinkImageByUrl(url);
    }

    this.logger.log(
      `Admin ${adminId} removed ${deletedCount} flagged product(s) [${deletedIds.join(', ')}] for vendor user ${vendorUserId}`,
    );

    return {
      deletedCount,
      message: `Removed ${deletedCount} flagged product(s).`,
    };
  }
}
