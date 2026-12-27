import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { SubsidiesService } from './subsidies.service';
import { QueryOfficerDashboardDto } from './dto/query-officer-dashboard.dto';
import { QueryOfficerSchemesDto } from './dto/query-officer-schemes.dto';
import { QueryOfficerClaimsDto } from './dto/query-officer-claims.dto';

@Controller('officer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OFFICER, Role.ADMIN)
export class OfficerConsoleController {
  constructor(private readonly subsidiesService: SubsidiesService) {}

  @Get('dashboard')
  async getDashboard(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: QueryOfficerDashboardDto,
  ) {
    return this.subsidiesService.getOfficerDashboard(
      user.id,
      query.municipalityId,
    );
  }

  @Get('schemes')
  async getSchemes(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: QueryOfficerSchemesDto,
  ) {
    return this.subsidiesService.getOfficerSchemes(user.id, query);
  }

  @Get('claims')
  async getClaims(
    @CurrentUser() user: CurrentUserPayload,
    @Query() query: QueryOfficerClaimsDto,
  ) {
    return this.subsidiesService.getOfficerClaims(user.id, query);
  }
}
