import {
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { GeoService } from './geo.service';

@Controller('geo')
export class GeoController {
  constructor(private readonly geoService: GeoService) {}

  @Get('provinces')
  @Header('Cache-Control', 'public, max-age=3600')
  async getProvinces() {
    return this.geoService.getProvinces();
  }

  @Get('provinces/:id/districts')
  @Header('Cache-Control', 'public, max-age=3600')
  async getDistrictsByProvince(@Param('id', ParseIntPipe) id: number) {
    return this.geoService.getDistrictsByProvince(id);
  }

  @Get('districts/:id/municipalities')
  @Header('Cache-Control', 'public, max-age=3600')
  async getMunicipalitiesByDistrict(@Param('id', ParseIntPipe) id: number) {
    return this.geoService.getMunicipalitiesByDistrict(id);
  }

  @Get('municipalities')
  @Header('Cache-Control', 'public, max-age=3600')
  async getAllMunicipalities() {
    return this.geoService.getAllMunicipalities();
  }

  @Get('municipalities/:id/wards')
  @Header('Cache-Control', 'public, max-age=3600')
  async getWardsByMunicipality(@Param('id', ParseIntPipe) id: number) {
    return this.geoService.getWardsByMunicipality(id);
  }
}
