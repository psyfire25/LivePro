import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FileCleanupService } from '../files/file-cleanup.service';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateEventDto, UpdateEventDto } from './dto/create-event.dto';

@Injectable()
export class EventsService {
  constructor(
    private prisma: PrismaService,
    private cleanup: FileCleanupService,
  ) {}

  list(workspaceIds: string[]) {
    return this.prisma.event.findMany({
      where: { workspaceId: { in: workspaceIds } },
      orderBy: { startAt: 'asc' },
    });
  }

  async get(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: {
        stages: true,
        tasks: { orderBy: { createdAt: 'desc' } },
        scheduleItems: { orderBy: { startAt: 'asc' } },
      },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  create(dto: CreateEventDto & { workspaceId: string }) {
    checkTimes(new Date(dto.startAt), new Date(dto.endAt));
    return this.prisma.event.create({
      data: {
        name: dto.name,
        type: dto.type,
        startAt: new Date(dto.startAt),
        endAt: new Date(dto.endAt),
        location: dto.location,
        workspaceId: dto.workspaceId,
      },
    });
  }

  async update(id: string, dto: UpdateEventDto) {
    const existing = await this.prisma.event.findUniqueOrThrow({
      where: { id },
    });
    const startAt = dto.startAt ? new Date(dto.startAt) : existing.startAt;
    const endAt = dto.endAt ? new Date(dto.endAt) : existing.endAt;
    checkTimes(startAt, endAt);
    return this.prisma.event.update({
      where: { id },
      data: {
        name: dto.name,
        type: dto.type,
        location: dto.location,
        startAt,
        endAt,
      },
    });
  }

  /**
   * Deletes the event with its stages, tasks, run of show, shifts, staffing
   * requests, bookings and budget. Finance entries stay, unlinked, except
   * artist fees not yet paid, which go with their bookings.
   */
  async remove(id: string) {
    await this.prisma.$transaction([
      this.prisma.financeEntry.deleteMany({
        where: { booking: { eventId: id }, paid: false },
      }),
      this.prisma.shift.deleteMany({ where: { eventId: id } }),
      this.prisma.event.delete({ where: { id } }),
    ]);
    await this.cleanup.sweep();
    return { ok: true };
  }
}

function checkTimes(start: Date, end: Date) {
  if (end <= start) {
    throw new BadRequestException('The event must end after it starts');
  }
}
