import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventType } from '../generated/prisma/client';
import { CreateEventDto } from './dto/create-event.dto';

@Injectable()
export class EventsService {
  constructor(private prisma: PrismaService) {}

  list(workspaceIds: string[]) {
    return this.prisma.event.findMany({
      where: { workspaceId: { in: workspaceIds } },
      orderBy: { startAt: 'desc' },
    });
  }

  async get(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: {
        stages: true,
        tasks: { orderBy: { createdAt: 'desc' }, take: 50 },
        scheduleItems: { orderBy: { startAt: 'asc' } },
      },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  create(dto: CreateEventDto & { workspaceId: string }) {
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
}
