import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateStageDto, UpdateStageDto } from './dto/create-stage.dto';

@Injectable()
export class StagesService {
  constructor(private prisma: PrismaService) {}

  list(eventId: string) {
    return this.prisma.stage.findMany({
      where: { eventId },
      orderBy: { name: 'asc' },
    });
  }

  create(eventId: string, dto: CreateStageDto) {
    return this.prisma.stage.create({
      data: {
        eventId,
        name: dto.name,
        notes: dto.notes,
      },
    });
  }

  async update(eventId: string, id: string, dto: UpdateStageDto) {
    await this.find(eventId, id);
    return this.prisma.stage.update({ where: { id }, data: dto });
  }

  /** Tasks, sets and bookings on the stage stay on the event, with no stage. */
  async remove(eventId: string, id: string) {
    await this.find(eventId, id);
    await this.prisma.stage.delete({ where: { id } });
    return { ok: true };
  }

  private async find(eventId: string, id: string) {
    const s = await this.prisma.stage.findFirst({ where: { id, eventId } });
    if (!s) throw new NotFoundException('Stage not found');
    return s;
  }
}
