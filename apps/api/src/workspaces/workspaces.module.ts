import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { WorkspacesService } from './workspaces.service';
import { WorkspacesController } from './workspaces.controller';
import { TeamService } from './team.service';
import { TeamController } from './team.controller';
import { InvitesController } from './invites.controller';

@Module({
  imports: [PrismaModule],
  providers: [WorkspacesService, TeamService],
  controllers: [WorkspacesController, TeamController, InvitesController],
  exports: [WorkspacesService],
})
export class WorkspacesModule {}
