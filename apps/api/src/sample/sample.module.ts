import { Module } from '@nestjs/common';
import { FinanceModule } from '../finance/finance.module';
import { TalentModule } from '../talent/talent.module';
import { TradersModule } from '../traders/traders.module';
import { WorkspacesModule } from '../workspaces/workspaces.module';
import { SampleController } from './sample.controller';
import { SampleService } from './sample.service';

@Module({
  imports: [WorkspacesModule, TalentModule, FinanceModule, TradersModule],
  controllers: [SampleController],
  providers: [SampleService],
  exports: [SampleService],
})
export class SampleModule {}
