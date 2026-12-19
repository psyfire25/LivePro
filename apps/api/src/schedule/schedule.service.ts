import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateScheduleItemDto } from './dto/create-schedule-item.dto';
import { UpdateScheduleItemDto } from './dto/update-schedule-item.dto';

@Injectable()
export class ScheduleService {
  constructor(private prisma: PrismaService) {}

  list(eventId: string) {
    return this.prisma.scheduleItem.findMany({
      where: { eventId },
      orderBy: [{ startAt: 'asc' }],
    });
  }

  create(eventId: string, dto: CreateScheduleItemDto) {
    return this.prisma.scheduleItem.create({
      data: {
        eventId,
        title: dto.title,
        kind: dto.kind,
        startAt: new Date(dto.startAt),
        endAt: new Date(dto.endAt),
        stageId: dto.stageId ?? undefined,
        notes: dto.notes,
        artist: dto.artist,
      },
    });
  }

  async update(eventId: string, id: string, dto: UpdateScheduleItemDto) {
    const existing = await this.prisma.scheduleItem.findFirst({
      where: { id, eventId },
    });
    if (!existing) throw new NotFoundException('Schedule item not found');
    fromTalent(existing.bookingId);
    const startAt = dto.startAt ? new Date(dto.startAt) : existing.startAt;
    const endAt = dto.endAt ? new Date(dto.endAt) : existing.endAt;
    if (endAt <= startAt) {
      throw new BadRequestException('It must end after it starts');
    }
    return this.prisma.scheduleItem.update({
      where: { id },
      data: { ...dto, startAt, endAt },
    });
  }

  async remove(eventId: string, id: string) {
    const existing = await this.prisma.scheduleItem.findFirst({
      where: { id, eventId },
    });
    if (!existing) throw new NotFoundException('Schedule item not found');
    fromTalent(existing.bookingId);
    await this.prisma.scheduleItem.delete({ where: { id } });
    return { ok: true };
  }
}

/** Sets made by Talent bookings follow the booking, so they're changed there. */
function fromTalent(bookingId: string | null) {
  if (bookingId) {
    throw new BadRequestException(
      'This set comes from a Talent booking; change the booking instead',
    );
  }
}
