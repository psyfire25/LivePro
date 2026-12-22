import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { FileCleanupService } from '../files/file-cleanup.service';
import { Prisma } from '../generated/prisma/client';
import {
  CreateArtistDto,
  CreateBookingDto,
  UpdateArtistDto,
  UpdateBookingDto,
} from './dto';

const bookingInclude = {
  artist: { select: { id: true, name: true, agent: true } },
  event: { select: { id: true, name: true, startAt: true, endAt: true } },
  stage: { select: { id: true, name: true } },
  scheduleItem: { select: { id: true } },
  financeEntry: { select: { id: true, paid: true } },
  contractFiles: {
    where: { uploadedAt: { not: null } },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      name: true,
      size: true,
      contentType: true,
      uploadedAt: true,
    },
  },
} as const;

type BookingRow = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;
type Tx = Prisma.TransactionClient;

/**
 * Artists and their bookings. A confirmed booking with set times appears on
 * the event's run of show, and a confirmed fee appears in Finance as a cost.
 */
@Injectable()
export class TalentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cleanup: FileCleanupService,
  ) {}

  // ─── Artists ────────────────────────────────────────────────────────────

  listArtists(workspaceId: string) {
    return this.prisma.artist.findMany({
      where: { workspaceId },
      orderBy: { name: 'asc' },
      include: {
        bookings: {
          where: { status: { not: 'CANCELLED' } },
          select: {
            id: true,
            status: true,
            event: { select: { startAt: true } },
          },
        },
      },
    });
  }

  async getArtist(workspaceId: string, id: string) {
    const a = await this.prisma.artist.findFirst({
      where: { id, workspaceId },
      include: {
        bookings: {
          orderBy: { event: { startAt: 'desc' } },
          include: bookingInclude,
        },
      },
    });
    if (!a) throw new NotFoundException('Artist not found');
    return a;
  }

  createArtist(workspaceId: string, dto: CreateArtistDto) {
    return this.prisma.artist.create({ data: { workspaceId, ...dto } });
  }

  async updateArtist(workspaceId: string, id: string, dto: UpdateArtistDto) {
    await this.findArtist(workspaceId, id);
    return this.prisma.$transaction(async (tx) => {
      const artist = await tx.artist.update({ where: { id }, data: dto });
      if (dto.name !== undefined || dto.agent !== undefined) {
        // Keep names on the run of show and in the books in step.
        const bookings = await tx.booking.findMany({
          where: { artistId: id },
          include: bookingInclude,
        });
        for (const b of bookings) await this.sync(tx, b);
      }
      return artist;
    });
  }

  /**
   * Removes the artist, their bookings and the run-of-show slots those made.
   * Fees already paid stay in Finance.
   */
  async deleteArtist(workspaceId: string, id: string) {
    await this.findArtist(workspaceId, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.financeEntry.deleteMany({
        where: { booking: { artistId: id }, paid: false },
      });
      await tx.artist.delete({ where: { id } });
    });
    await this.cleanup.sweep();
    return { ok: true };
  }

  // ─── Bookings ───────────────────────────────────────────────────────────

  listBookings(
    workspaceId: string,
    filter: { eventId?: string; artistId?: string },
  ) {
    return this.prisma.booking.findMany({
      where: { workspaceId, ...filter },
      orderBy: [{ event: { startAt: 'asc' } }, { setStart: 'asc' }],
      include: bookingInclude,
    });
  }

  async createBooking(workspaceId: string, dto: CreateBookingDto) {
    const artist = await this.findArtist(workspaceId, dto.artistId);
    await this.findEvent(workspaceId, dto.eventId);
    await this.checkStage(dto.eventId, dto.stageId);
    const setStart = toDate(dto.setStart);
    const setEnd = toDate(dto.setEnd);
    checkTimes(setStart, setEnd);
    return this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.create({
        data: {
          workspaceId,
          artistId: dto.artistId,
          eventId: dto.eventId,
          stageId: dto.stageId ?? null,
          status: dto.status,
          contract: dto.contract,
          notes: dto.notes,
          setStart,
          setEnd,
          feeMinor: dto.feeMinor ?? artist.defaultFeeMinor ?? 0,
        },
        include: bookingInclude,
      });
      return this.sync(tx, b);
    });
  }

  async updateBooking(workspaceId: string, id: string, dto: UpdateBookingDto) {
    const existing = await this.findBooking(workspaceId, id);
    if (
      (dto.artistId && dto.artistId !== existing.artistId) ||
      (dto.eventId && dto.eventId !== existing.eventId)
    ) {
      throw new BadRequestException(
        "A booking's artist and event can't change; cancel it and book again",
      );
    }
    await this.checkStage(existing.eventId, dto.stageId);
    const setStart =
      dto.setStart !== undefined ? toDate(dto.setStart) : existing.setStart;
    const setEnd =
      dto.setEnd !== undefined ? toDate(dto.setEnd) : existing.setEnd;
    checkTimes(setStart, setEnd);
    return this.prisma.$transaction(async (tx) => {
      const b = await tx.booking.update({
        where: { id },
        data: {
          stageId: dto.stageId,
          status: dto.status,
          contract: dto.contract,
          notes: dto.notes,
          feeMinor: dto.feeMinor,
          setStart,
          setEnd,
        },
        include: bookingInclude,
      });
      return this.sync(tx, b);
    });
  }

  /** Deletes the booking and its slot; an unpaid fee goes too, a paid one stays. */
  async deleteBooking(workspaceId: string, id: string) {
    await this.findBooking(workspaceId, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.financeEntry.deleteMany({
        where: { bookingId: id, paid: false },
      });
      await tx.booking.delete({ where: { id } });
    });
    await this.cleanup.sweep();
    return { ok: true };
  }

  /**
   * Brings the run-of-show slot and the Finance cost into line with the
   * booking. Both exist only while it is confirmed; the slot also needs times.
   */
  private async sync(tx: Tx, b: BookingRow): Promise<BookingRow> {
    const confirmed = b.status === 'CONFIRMED';
    const artist = await tx.artist.findUniqueOrThrow({
      where: { id: b.artistId },
      select: { name: true, agent: true },
    });

    if (confirmed && b.setStart && b.setEnd) {
      const slot = {
        eventId: b.eventId,
        stageId: b.stageId,
        title: artist.name,
        artist: artist.name,
        kind: 'PERFORMANCE' as const,
        startAt: b.setStart,
        endAt: b.setEnd,
      };
      await tx.scheduleItem.upsert({
        where: { bookingId: b.id },
        create: { ...slot, bookingId: b.id },
        update: slot,
      });
    } else {
      await tx.scheduleItem.deleteMany({ where: { bookingId: b.id } });
    }

    const entry = await tx.financeEntry.findUnique({
      where: { bookingId: b.id },
    });
    if (confirmed && b.feeMinor > 0) {
      const fields = {
        eventId: b.eventId,
        description: `${artist.name} fee`,
        counterparty: artist.agent ?? artist.name,
        amountMinor: b.feeMinor,
      };
      if (!entry) {
        await tx.financeEntry.create({
          data: {
            ...fields,
            workspaceId: b.workspaceId,
            bookingId: b.id,
            kind: 'EXPENSE',
            category: 'TALENT',
            date: b.event.startAt,
          },
        });
      } else if (!entry.paid) {
        await tx.financeEntry.update({ where: { id: entry.id }, data: fields });
      }
    } else if (entry && !entry.paid) {
      await tx.financeEntry.delete({ where: { id: entry.id } });
    }

    return tx.booking.findUniqueOrThrow({
      where: { id: b.id },
      include: bookingInclude,
    });
  }

  private async findArtist(workspaceId: string, id: string) {
    const a = await this.prisma.artist.findFirst({
      where: { id, workspaceId },
    });
    if (!a) throw new NotFoundException('Artist not found');
    return a;
  }

  private async findBooking(workspaceId: string, id: string) {
    const b = await this.prisma.booking.findFirst({
      where: { id, workspaceId },
    });
    if (!b) throw new NotFoundException('Booking not found');
    return b;
  }

  private async findEvent(workspaceId: string, id: string) {
    const e = await this.prisma.event.findFirst({ where: { id, workspaceId } });
    if (!e) throw new NotFoundException('Event not found');
    return e;
  }

  private async checkStage(eventId: string, stageId?: string | null) {
    if (!stageId) return;
    const s = await this.prisma.stage.findFirst({
      where: { id: stageId, eventId },
    });
    if (!s) throw new NotFoundException('Stage not found');
  }
}

const toDate = (v: string | null | undefined) => (v ? new Date(v) : null);

function checkTimes(start: Date | null, end: Date | null) {
  if ((start === null) !== (end === null)) {
    throw new BadRequestException('Give both set times, or neither');
  }
  if (start && end && end <= start) {
    throw new BadRequestException('The set must end after it starts');
  }
}
