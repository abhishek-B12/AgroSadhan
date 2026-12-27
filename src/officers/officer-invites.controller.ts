import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import {
  CurrentUser,
  CurrentUserPayload,
} from '../common/decorators/current-user.decorator';
import { CreateOfficerInviteDto } from './dto/create-officer-invite.dto';
import { OfficersService } from './officers.service';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class OfficerInvitesController {
  constructor(private readonly officersService: OfficersService) {}

  @Post('officer-invites')
  async createInvite(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateOfficerInviteDto,
  ) {
    return this.officersService.createInvite(user.id, dto);
  }

  @Get('officer-invites')
  async listInvites() {
    return this.officersService.listInvites();
  }

  @Delete('officer-invites/:id')
  async revokeInvite(@Param('id', ParseIntPipe) id: number) {
    return this.officersService.revokeInvite(id);
  }

  @Get('officers')
  async listOfficers() {
    return this.officersService.listOfficers();
  }
}
