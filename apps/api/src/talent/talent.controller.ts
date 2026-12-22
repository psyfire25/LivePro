import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { WorkspaceRole } from '../generated/prisma/client';
import {
  CreateArtistDto,
  CreateBookingDto,
  CreateContractFileDto,
  UpdateArtistDto,
  UpdateBookingDto,
} from './dto';
import { ContractFilesService } from './contract-files.service';
import { TalentService } from './talent.service';

const RANK: Record<WorkspaceRole, number> = {
  STAFF: 1,
  LEAD: 2,
  MANAGER: 3,
  DIRECTOR: 4,
};

/**
 * Hides money and private contact details from members below MANAGER, who
 * still see the line-up, set times and riders they need to run the show.
 */
export function redact<T extends Record<string, unknown>>(
  row: T,
  role: WorkspaceRole,
): T {
  if (RANK[role] >= RANK.MANAGER) return row;
  const out: Record<string, unknown> = { ...row };
  for (const k of [
    'feeMinor',
    'defaultFeeMinor',
    'email',
    'phone',
    'financeEntry',
    'contractFiles',
  ]) {
    if (k in out) out[k] = null;
  }
  if (Array.isArray(out.bookings)) {
    out.bookings = (out.bookings as Record<string, unknown>[]).map((b) =>
      redact(b, role),
    );
  }
  return out as T;
}

/**
 * Artists and bookings for a workspace with the TALENT module. Everyone in the
 * workspace sees the line-up; managers book artists and see fees.
 */
@ApiTags('talent')
@Controller('workspaces/:workspaceId/talent')
export class TalentController {
  constructor(
    private readonly access: AccessService,
    private readonly talent: TalentService,
    private readonly files: ContractFilesService,
  ) {}

  private can(u: AuthUser, w: string, min: WorkspaceRole = 'STAFF') {
    return this.access.assertModule(u.id, w, 'TALENT', min);
  }

  // ─── Artists ────────────────────────────────────────────────────────────
  @Get('artists')
  async artists(@CurrentUser() u: AuthUser, @Param('workspaceId') w: string) {
    const role = await this.can(u, w);
    return (await this.talent.listArtists(w)).map((a) => redact(a, role));
  }

  @Get('artists/:id')
  async artist(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
  ) {
    const role = await this.can(u, w);
    return redact(await this.talent.getArtist(w, id), role);
  }

  @Post('artists')
  async createArtist(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: CreateArtistDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.talent.createArtist(w, dto);
  }

  @Patch('artists/:id')
  async updateArtist(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: UpdateArtistDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.talent.updateArtist(w, id, dto);
  }

  @Delete('artists/:id')
  async deleteArtist(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.talent.deleteArtist(w, id);
  }

  // ─── Bookings ───────────────────────────────────────────────────────────
  @Get('bookings')
  @ApiQuery({ name: 'eventId', required: false })
  @ApiQuery({ name: 'artistId', required: false })
  async bookings(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Query('eventId') eventId?: string,
    @Query('artistId') artistId?: string,
  ) {
    const role = await this.can(u, w);
    const rows = await this.talent.listBookings(w, {
      eventId: eventId || undefined,
      artistId: artistId || undefined,
    });
    return rows.map((b) => redact(b, role));
  }

  @Post('bookings')
  async createBooking(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Body() dto: CreateBookingDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.talent.createBooking(w, dto);
  }

  @Patch('bookings/:id')
  async updateBooking(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: UpdateBookingDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.talent.updateBooking(w, id, dto);
  }

  @Delete('bookings/:id')
  async deleteBooking(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.talent.deleteBooking(w, id);
  }

  // ─── Contract files (Manager+) ──────────────────────────────────────────

  /** Reserves a file and says where to send it. Finish with `:fileId/complete`. */
  @Post('bookings/:id/files')
  async startUpload(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('id') id: string,
    @Body() dto: CreateContractFileDto,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.files.start(w, id, u.id, dto);
  }

  @Post('files/:fileId/complete')
  async completeUpload(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('fileId') fileId: string,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.files.complete(w, fileId);
  }

  /** A private link to the file that stops working after a few minutes. */
  @Get('files/:fileId/link')
  async fileLink(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('fileId') fileId: string,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.files.link(w, fileId);
  }

  @Delete('files/:fileId')
  async deleteFile(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') w: string,
    @Param('fileId') fileId: string,
  ) {
    await this.can(u, w, 'MANAGER');
    return this.files.remove(w, fileId);
  }
}
