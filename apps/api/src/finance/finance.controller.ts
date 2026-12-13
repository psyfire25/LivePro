import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { EntryKind } from '../generated/prisma/client';
import { CreateEntryDto, SetBudgetDto, UpdateEntryDto } from './dto';
import { FinanceService } from './finance.service';

const date = (v: string | undefined, name: string) => {
  if (!v) return undefined;
  const d = new Date(v);
  if (Number.isNaN(d.getTime()))
    throw new BadRequestException(`${name} must be a date`);
  return d;
};

/** The books for a workspace with the FINANCE module; managers and directors only. */
@ApiTags('finance')
@Controller('workspaces/:workspaceId/finance')
export class FinanceController {
  constructor(
    private readonly access: AccessService,
    private readonly finance: FinanceService,
  ) {}

  private can(u: AuthUser, w: string) {
    return this.access.assertModule(u.id, w, 'FINANCE', 'MANAGER');
  }

  @Get('overview')
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  async overview(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    await this.can(u, w);
    return this.finance.overview(w, {
      from: date(from, 'from'),
      to: date(to, 'to'),
    });
  }

  @Get('events/:eventId')
  async eventSummary(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('eventId') eventId: string,
  ) {
    await this.can(u, w);
    return this.finance.eventSummary(w, eventId);
  }

  @Get('events/:eventId/budget')
  async budget(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('eventId') eventId: string,
  ) {
    await this.can(u, w);
    return this.finance.getBudget(w, eventId);
  }

  @Put('events/:eventId/budget')
  async setBudget(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('eventId') eventId: string,
    @Body() dto: SetBudgetDto,
  ) {
    await this.can(u, w);
    return this.finance.setBudget(w, eventId, dto.lines);
  }

  @Get('entries')
  @ApiQuery({ name: 'eventId', required: false })
  @ApiQuery({ name: 'kind', required: false, enum: EntryKind })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'unpaid', required: false, type: Boolean })
  async entries(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Query('eventId') eventId?: string,
    @Query('kind') kind?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('unpaid') unpaid?: string,
  ) {
    await this.can(u, w);
    if (kind && !(kind in EntryKind)) {
      throw new BadRequestException('kind must be INCOME or EXPENSE');
    }
    return this.finance.listEntries(w, {
      eventId: eventId || undefined,
      kind: (kind as EntryKind) || undefined,
      from: date(from, 'from'),
      to: date(to, 'to'),
      unpaid: unpaid === 'true',
    });
  }

  @Post('entries')
  async createEntry(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: CreateEntryDto,
  ) {
    await this.can(u, w);
    return this.finance.createEntry(w, u.id, dto);
  }

  @Patch('entries/:id')
  async updateEntry(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: UpdateEntryDto,
  ) {
    await this.can(u, w);
    return this.finance.updateEntry(w, id, dto);
  }

  @Delete('entries/:id')
  async deleteEntry(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
  ) {
    await this.can(u, w);
    return this.finance.deleteEntry(w, id);
  }
}
