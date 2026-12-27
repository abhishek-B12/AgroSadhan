import {
  BadRequestException,
  CanActivate,
  Controller,
  Get,
  Header,
  Injectable,
  NotFoundException,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RateLimit } from '../common/decorators/rate-limit.decorator';
import { RateLimitGuard } from '../common/guards/rate-limit.guard';
import { DemoOutboxService } from './demo-outbox.service';
import { QueryDemoOutboxDto } from './dto/query-demo-outbox.dto';

@Injectable()
export class DemoModeGuard implements CanActivate {
  canActivate(): boolean {
    if (process.env.DEMO_MODE !== '1') {
      throw new NotFoundException('Not found');
    }
    return true;
  }
}

@Controller('demo')
@UseGuards(DemoModeGuard, RateLimitGuard)
export class DemoController {
  constructor(private readonly demoOutbox: DemoOutboxService) {}

  @Get('outbox')
  @RateLimit(30, 600)
  @Header('X-AgroSadhan-Demo', 'simulated')
  getOutbox(@Query() query: QueryDemoOutboxDto) {
    if (!query.phone && !query.email) {
      throw new BadRequestException({
        message: 'Validation failed',
        error: 'Validation Failed',
        errors: {
          phone: ['Either phone or email query parameter is required'],
        },
      });
    }

    if (query.phone && query.email) {
      throw new BadRequestException({
        message: 'Validation failed',
        error: 'Validation Failed',
        errors: {
          phone: ['Provide either phone or email, not both'],
        },
      });
    }

    const destination = (query.phone ?? query.email)!;
    return this.demoOutbox.get(destination);
  }
}
