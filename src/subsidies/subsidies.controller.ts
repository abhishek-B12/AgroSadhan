import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { SubsidiesService } from './subsidies.service';
import { CreateSchemeDto } from './dto/create-scheme.dto';
import { UpdateSchemeDto } from './dto/update-scheme.dto';
import { UpdateSchemeStatusDto } from './dto/update-scheme-status.dto';
import { ApplySubsidyDto } from './dto/apply-subsidy.dto';
import { ReviewApplicationDto } from './dto/review-application.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { Role, SchemeStatus } from '@prisma/client';

@Controller('subsidies')
export class SubsidiesController {
  constructor(private readonly subsidiesService: SubsidiesService) {}

  /**
   * Public browsing of subsidy schemes
   */
  @Get('schemes')
  async getSchemes(
    @Query('municipalityId') municipalityId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('status') status?: SchemeStatus,
  ) {
    return this.subsidiesService.getSchemes(
      municipalityId ? parseInt(municipalityId, 10) : undefined,
      categoryId ? parseInt(categoryId, 10) : undefined,
      status,
    );
  }

  /**
   * Public / Farmer view scheme details
   */
  @Get('schemes/:id')
  async getSchemeById(@Param('id', ParseIntPipe) id: number) {
    return this.subsidiesService.getSchemeById(id);
  }

  /**
   * Officer publishes new subsidy scheme and municipal quota
   */
  @Post('schemes')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async createScheme(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateSchemeDto,
  ) {
    return this.subsidiesService.createScheme(user.id, dto);
  }

  /**
   * Officer edits a subsidy scheme (rate/cap/ward/category/unit locked after applications exist)
   */
  @Patch('schemes/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async updateScheme(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSchemeDto,
  ) {
    return this.subsidiesService.updateScheme(user.id, id, dto);
  }

  /**
   * Officer updates scheme status (ACTIVE, CLOSED, DRAFT)
   */
  @Patch('schemes/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async updateSchemeStatus(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSchemeStatusDto,
  ) {
    return this.subsidiesService.updateSchemeStatus(user.id, id, dto);
  }

  /**
   * Farmer applies for a government subsidy scheme
   */
  @Post('applications')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.FARMER)
  async applyForSubsidy(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ApplySubsidyDto,
  ) {
    return this.subsidiesService.applyForSubsidy(user.id, dto);
  }

  /**
   * Farmer views their application history
   */
  @Get('applications/my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.FARMER)
  async getMyApplications(@CurrentUser() user: CurrentUserPayload) {
    return this.subsidiesService.getMyApplications(user.id);
  }

  /**
   * Officer views all applications under a scheme
   */
  @Get('schemes/:id/applications')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async getSchemeApplications(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) schemeId: number,
  ) {
    return this.subsidiesService.getSchemeApplications(user.id, schemeId);
  }

  /**
   * Officer reviews an application (APPROVED or REJECTED)
   */
  @Patch('applications/:id/review')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async reviewApplication(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewApplicationDto,
  ) {
    return this.subsidiesService.reviewApplication(user.id, id, dto);
  }

  /**
   * Generate printable voucher data for an approved claim
   */
  @Get('applications/:id/voucher')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.FARMER, Role.OFFICER, Role.ADMIN)
  async getApplicationVoucher(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.subsidiesService.getApplicationVoucher(user.id, id);
  }

  /**
   * Mark an approved claim voucher as collected (once only)
   */
  @Post('applications/:id/collect')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async collectVoucher(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.subsidiesService.collectVoucher(user.id, id);
  }

  /**
   * Look up approved claim voucher by code (AG-SUB-YYYY-NNNNN)
   */
  @Get('vouchers/:code')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async getVoucherByCode(
    @CurrentUser() user: CurrentUserPayload,
    @Param('code') code: string,
  ) {
    return this.subsidiesService.getVoucherByCode(user.id, code);
  }
}
