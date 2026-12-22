import { ScheduleModule } from './schedule/schedule.module';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { MeController } from './me/me.controller';
import { AccountService } from './me/account.service';
import { AppService } from './app.service';
import { PrismaModule } from '../prisma/prisma.module';
import { EventsModule } from './events/events.module';
import { StagesModule } from './stages/stages.module';
import { TasksModule } from './tasks/tasks.module';
import { WorkspacesModule } from './workspaces/workspaces.module';
import { NotificationsModule } from './notifications/notifications.module';
import { StaffingModule } from './staffing/staffing.module';
import { AuthModule } from './auth/auth.module';
import { TradersModule } from './traders/traders.module';
import { TalentModule } from './talent/talent.module';
import { FinanceModule } from './finance/finance.module';
import { FilesModule } from './files/files.module';
import { SampleModule } from './sample/sample.module';

@Module({
  imports: [
    ScheduleModule,
    PrismaModule,
    AuthModule,
    FilesModule,
    EventsModule,
    StagesModule,
    TasksModule,
    WorkspacesModule,
    NotificationsModule,
    StaffingModule,
    TradersModule,
    TalentModule,
    FinanceModule,
    SampleModule,
  ],
  controllers: [AppController, MeController],
  providers: [AppService, AccountService],
})
export class AppModule {}
