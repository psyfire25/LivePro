import { Module } from '@nestjs/common';
import { ContractFilesService } from './contract-files.service';
import { TalentController } from './talent.controller';
import { TalentService } from './talent.service';

@Module({
  controllers: [TalentController],
  providers: [TalentService, ContractFilesService],
  exports: [TalentService],
})
export class TalentModule {}
