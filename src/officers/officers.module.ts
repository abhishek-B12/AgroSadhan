import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module';
import { OfficerInvitesController } from './officer-invites.controller';
import { OfficersController } from './officers.controller';
import { OfficersService } from './officers.service';

@Module({
  imports: [CommonModule],
  controllers: [OfficerInvitesController, OfficersController],
  providers: [OfficersService],
  exports: [OfficersService],
})
export class OfficersModule {}
