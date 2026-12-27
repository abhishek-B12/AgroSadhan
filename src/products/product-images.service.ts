import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { PrismaService } from '../common/prisma/prisma.service';
import { ProductsService } from './products.service';

export interface UploadedProductImageFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

const MAX_IMAGE_SIZE_BYTES = 3 * 1024 * 1024;
const IMAGE_URL_PREFIX = '/api/v1/products/images/';
const MANAGED_IMAGE_REGEX = /^[a-f0-9]{32}\.(jpg|png|webp)$/;

@Injectable()
export class ProductImagesService {
  private readonly logger = new Logger(ProductImagesService.name);
  private readonly storageDir = path.resolve(
    process.cwd(),
    'storage',
    'product-images',
  );

  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => ProductsService))
    private readonly productsService: ProductsService,
  ) {}

  private detectImageSignature(buffer: Buffer): { mimeType: string; ext: string } {
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return { mimeType: 'image/jpeg', ext: '.jpg' };
    }

    if (
      buffer.length >= 4 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return { mimeType: 'image/png', ext: '.png' };
    }

    if (
      buffer.length >= 12 &&
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    ) {
      return { mimeType: 'image/webp', ext: '.webp' };
    }

    throw new BadRequestException('Image must be a genuine JPG, PNG or WebP');
  }

  async uploadImage(
    userId: number,
    productId: number,
    file: UploadedProductImageFile,
  ) {
    const vendorProfile = await this.productsService.getVerifiedVendorProfile(
      userId,
      'Vendor profile not found.',
    );

    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new BadRequestException('Product image file is required.');
    }

    if (
      file.size > MAX_IMAGE_SIZE_BYTES ||
      file.buffer.length > MAX_IMAGE_SIZE_BYTES
    ) {
      throw new BadRequestException('Image must not exceed 3 MB.');
    }

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, vendorProfileId: true, imageUrl: true },
    });

    if (!product) {
      throw new NotFoundException(`Product with ID ${productId} not found.`);
    }

    if (product.vendorProfileId !== vendorProfile.id) {
      throw new ForbiddenException(
        'You do not have permission to modify this product.',
      );
    }

    const { ext } = this.detectImageSignature(file.buffer);
    await fs.mkdir(this.storageDir, { recursive: true });

    const storedName = `${randomBytes(16).toString('hex')}${ext}`;
    const targetPath = path.join(this.storageDir, storedName);
    const nextImageUrl = `${IMAGE_URL_PREFIX}${storedName}`;

    await fs.writeFile(targetPath, file.buffer);

    let updated: { id: number; imageUrl: string | null };
    try {
      updated = await this.prisma.product.update({
        where: { id: productId },
        data: { imageUrl: nextImageUrl },
        select: { id: true, imageUrl: true },
      });
    } catch (error) {
      await fs.unlink(targetPath).catch(() => undefined);
      throw error;
    }

    if (product.imageUrl && product.imageUrl !== nextImageUrl) {
      await this.unlinkImageByUrl(product.imageUrl);
    }

    this.logger.log(
      `Vendor ${vendorProfile.id} uploaded image for product ${productId}`,
    );
    return {
      id: updated.id,
      imageUrl: updated.imageUrl,
    };
  }

  async getImageFile(name: string) {
    if (!MANAGED_IMAGE_REGEX.test(name)) {
      throw new NotFoundException('Product image not found.');
    }

    let storageRealDir: string;
    try {
      storageRealDir = await fs.realpath(this.storageDir);
    } catch {
      throw new NotFoundException('Product image not found.');
    }

    const candidatePath = path.resolve(storageRealDir, name);
    let resolvedPath: string;
    try {
      resolvedPath = await fs.realpath(candidatePath);
    } catch {
      throw new NotFoundException('Product image not found.');
    }

    if (!resolvedPath.startsWith(storageRealDir + path.sep)) {
      throw new NotFoundException('Product image not found.');
    }

    const stat = await fs.stat(resolvedPath).catch(() => null);
    if (!stat || !stat.isFile()) {
      throw new NotFoundException('Product image not found.');
    }

    const ext = path.extname(name).toLowerCase();
    const mimeType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';

    return {
      path: resolvedPath,
      mimeType,
    };
  }

  async unlinkImageByUrl(imageUrl?: string | null): Promise<void> {
    if (!imageUrl || !imageUrl.startsWith(IMAGE_URL_PREFIX)) {
      return;
    }

    const filename = imageUrl.slice(IMAGE_URL_PREFIX.length);
    if (!MANAGED_IMAGE_REGEX.test(filename)) {
      return;
    }

    const filePath = path.join(this.storageDir, filename);
    try {
      await fs.unlink(filePath);
    } catch (err: any) {
      if (err?.code !== 'ENOENT') {
        this.logger.error(
          `Failed to unlink product image ${filename}: ${err?.message || err}`,
        );
      }
    }
  }
}
