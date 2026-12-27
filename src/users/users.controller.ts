import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { UsersService } from './users.service';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateWardDto } from './dto/update-ward.dto';
import { ReviewVerificationDto } from './dto/review-verification.dto';
import { AdminSetWardDto } from './dto/admin-set-ward.dto';
import { RevokeVerificationDto } from './dto/revoke-verification.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  async getProfile(@CurrentUser() user: CurrentUserPayload) {
    return this.usersService.getProfile(user.id);
  }

  @Get('pending-verification')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async listPendingVerifications(
    @CurrentUser() user: CurrentUserPayload,
    @Query('municipalityId') municipalityId?: string,
  ) {
    const parsedMunId = municipalityId ? parseInt(municipalityId, 10) : undefined;
    return this.usersService.listPendingVerifications(
      user.id,
      parsedMunId && Number.isFinite(parsedMunId) ? parsedMunId : undefined,
    );
  }

  @Get('rejected-verification')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async listRejectedVerifications(
    @CurrentUser() user: CurrentUserPayload,
    @Query('municipalityId') municipalityId?: string,
  ) {
    const parsedMunId = municipalityId ? parseInt(municipalityId, 10) : undefined;
    return this.usersService.listRejectedVerifications(
      user.id,
      parsedMunId && Number.isFinite(parsedMunId) ? parsedMunId : undefined,
    );
  }

  @Patch(':id/verification')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.OFFICER, Role.ADMIN)
  async reviewVerification(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewVerificationDto,
  ) {
    return this.usersService.reviewVerification(user.id, id, dto);
  }

  @Put('me')
  async updateProfile(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Patch('me/ward')
  async updateWard(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpdateWardDto,
  ) {
    return this.usersService.updateWard(user.id, dto);
  }

  @Patch(':id/ward')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async adminSetWard(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdminSetWardDto,
  ) {
    return this.usersService.adminSetWard(user.id, id, dto);
  }

  @Patch(':id/revoke-verification')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async revokeVerification(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RevokeVerificationDto,
  ) {
    return this.usersService.revokeVerification(user.id, id, dto);
  }

  @Post('me/password')
  @UseGuards(RateLimitGuard)
  @RateLimit(10, 900)
  async changePassword(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(user.id, dto);
  }

  @Delete('me')
  @UseGuards(RateLimitGuard)
  @RateLimit(10, 900)
  async deleteAccount(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: DeleteAccountDto,
  ) {
    return this.usersService.deleteAccount(user.id, dto.currentPassword);
  }
}
