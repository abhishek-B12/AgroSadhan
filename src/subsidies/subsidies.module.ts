import { Module } from '@nestjs/common';
import { SubsidiesService } from './subsidies.service';
import { SubsidiesController } from './subsidies.controller';
import { OfficerConsoleController } from './officer-console.controller';
import { PrismaModule } from '../common/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [SubsidiesController, OfficerConsoleController],
  providers: [SubsidiesService],
  exports: [SubsidiesService],
})
export class SubsidiesModule {}
