import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { RegisterOfficerDto } from './dto/register-officer.dto';
import { OfficersService } from './officers.service';

@Controller('officers')
export class OfficersController {
  constructor(private readonly officersService: OfficersService) {}

  @Post('register')
  @UseGuards(RateLimitGuard)
  @RateLimit(5, 3600)
  async register(@Body() dto: RegisterOfficerDto) {
    return this.officersService.registerOfficer(dto);
  }
}
