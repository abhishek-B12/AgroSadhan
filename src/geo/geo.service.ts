import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

@Injectable()
export class GeoService {
  constructor(private readonly prisma: PrismaService) {}

  async getProvinces() {
    return this.prisma.province.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
      },
    });
  }

  async getDistrictsByProvince(provinceId: number) {
    const province = await this.prisma.province.findUnique({
      where: { id: provinceId },
      select: { id: true },
    });
    if (!province) {
      throw new NotFoundException(`Province with ID ${provinceId} not found.`);
    }

    return this.prisma.district.findMany({
      where: { provinceId },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        provinceId: true,
      },
    });
  }

  async getMunicipalitiesByDistrict(districtId: number) {
    const district = await this.prisma.district.findUnique({
      where: { id: districtId },
      select: { id: true },
    });
    if (!district) {
      throw new NotFoundException(`District with ID ${districtId} not found.`);
    }

    return this.prisma.municipality.findMany({
      where: { districtId },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        districtId: true,
      },
    });
  }

  async getAllMunicipalities() {
    const municipalities = await this.prisma.municipality.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        code: true,
        district: {
          select: {
            name: true,
            province: {
              select: {
                name: true,
              },
            },
          },
        },
      },
    });

    return municipalities.map((m) => ({
      id: m.id,
      name: m.name,
      code: m.code,
      districtName: m.district.name,
      provinceName: m.district.province.name,
    }));
  }

  async getWardsByMunicipality(municipalityId: number) {
    const municipality = await this.prisma.municipality.findUnique({
      where: { id: municipalityId },
      select: { id: true },
    });
    if (!municipality) {
      throw new NotFoundException(
        `Municipality with ID ${municipalityId} not found.`,
      );
    }

    return this.prisma.ward.findMany({
      where: { municipalityId },
      orderBy: { wardNumber: 'asc' },
      select: {
        id: true,
        wardNumber: true,
      },
    });
  }
}
