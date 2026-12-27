import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getCategories() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
      },
    });
  }

  async getUnits() {
    return this.prisma.measurementUnit.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        symbol: true,
      },
    });
  }

  private async generateUniqueSlug(name: string): Promise<string> {
    const hasAsciiLetters = /[a-z]/i.test(name);
    const asciiSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const baseSlug =
      hasAsciiLetters && asciiSlug.length > 0
        ? asciiSlug
        : `category-${randomBytes(3).toString('hex')}`;

    let candidate = baseSlug;
    let suffix = 2;
    while (
      await this.prisma.category.findUnique({
        where: { slug: candidate },
        select: { id: true },
      })
    ) {
      candidate = `${baseSlug}-${suffix++}`;
    }

    return candidate;
  }

  async createCategory(adminId: number, dto: CreateCategoryDto) {
    const name = dto.name.trim();
    const existingByName = await this.prisma.category.findFirst({
      where: { name },
      select: { id: true },
    });
    if (existingByName) {
      throw new ConflictException('A category with this name already exists');
    }

    const slug = await this.generateUniqueSlug(name);

    const created = await this.prisma.category.create({
      data: {
        name,
        slug,
        description: dto.description ?? null,
        icon: dto.icon ?? null,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        createdAt: true,
      },
    });

    this.logger.log(
      `Admin ${adminId} created category ${created.id} (${created.slug})`,
    );
    return created;
  }

  async updateCategory(adminId: number, id: number, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`Category with ID ${id} not found.`);
    }

    let nextName = existing.name;
    if (dto.name !== undefined) {
      nextName = dto.name.trim();
      if (nextName !== existing.name) {
        const duplicate = await this.prisma.category.findFirst({
          where: {
            name: nextName,
            id: { not: id },
          },
          select: { id: true },
        });
        if (duplicate) {
          throw new ConflictException('A category with this name already exists');
        }
      }
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: {
        name: nextName,
        description:
          dto.description !== undefined ? dto.description : existing.description,
        icon: dto.icon !== undefined ? dto.icon : existing.icon,
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        updatedAt: true,
      },
    });

    this.logger.log(`Admin ${adminId} updated category ${id}`);
    return updated;
  }

  async deleteCategory(adminId: number, id: number) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            products: true,
            subsidySchemes: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Category with ID ${id} not found.`);
    }

    const productsCount = existing._count.products;
    const schemesCount = existing._count.subsidySchemes;
    if (productsCount > 0 || schemesCount > 0) {
      const pLabel =
        productsCount === 1 ? '1 product' : `${productsCount} products`;
      const sLabel =
        schemesCount === 1 ? '1 scheme' : `${schemesCount} schemes`;
      throw new BadRequestException(
        `Category is linked to ${pLabel} and ${sLabel}. Reassign or remove them first.`,
      );
    }

    await this.prisma.category.delete({
      where: { id },
    });

    this.logger.log(`Admin ${adminId} deleted category ${id}`);
    return {
      message: 'Category deleted successfully.',
    };
  }
}
