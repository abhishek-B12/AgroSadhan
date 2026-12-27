import {
  Controller,
  Get,
  Put,
  Body,
  UseGuards,
} from '@nestjs/common';
import { VendorsService } from './vendors.service';
import { UpdateVendorProfileDto } from './dto/update-vendor-profile.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { Role } from '@prisma/client';

@Controller('vendors')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  @Get('profile')
  @Roles(Role.VENDOR, Role.ADMIN)
  async getProfile(@CurrentUser() user: CurrentUserPayload) {
    return this.vendorsService.getProfile(user.id);
  }

  @Put('profile')
  @Roles(Role.VENDOR)
  async updateProfile(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateVendorProfileDto,
  ) {
    return this.vendorsService.updateProfile(user.id, dto);
  }

  @Get('dashboard')
  @Roles(Role.VENDOR)
  async getDashboard(@CurrentUser() user: CurrentUserPayload) {
    return this.vendorsService.getDashboard(user.id);
  }
}
