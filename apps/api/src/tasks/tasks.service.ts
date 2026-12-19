import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTaskDto, UpdateTaskDto } from './dto/create-task.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { TaskPriority } from '../generated/prisma/client';

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  list(eventId: string) {
    return this.prisma.task.findMany({
      where: { eventId },
      orderBy: { createdAt: 'desc' },
    });
  }

  create(eventId: string, dto: CreateTaskDto) {
    return this.prisma.task.create({
      data: {
        eventId,
        title: dto.title,
        description: dto.description ?? undefined,
        priority: dto.priority ?? 'MEDIUM',
        dueAt: dto.dueAt ? new Date(dto.dueAt) : undefined,
        stageId: dto.stageId ?? undefined,
      },
    });
  }

  async updateStatus(eventId: string, id: string, dto: UpdateTaskStatusDto) {
    const existing = await this.prisma.task.findFirst({
      where: { id, eventId },
    });
    if (!existing) throw new NotFoundException('Task not found');
    return this.prisma.task.update({
      where: { id },
      data: { status: dto.status },
    });
  }

  async update(eventId: string, id: string, dto: UpdateTaskDto) {
    await this.find(eventId, id);
    return this.prisma.task.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        priority: dto.priority,
        stageId: dto.stageId,
        dueAt:
          dto.dueAt === undefined
            ? undefined
            : dto.dueAt
              ? new Date(dto.dueAt)
              : null,
      },
    });
  }

  async remove(eventId: string, id: string) {
    await this.find(eventId, id);
    await this.prisma.task.delete({ where: { id } });
    return { ok: true };
  }

  private async find(eventId: string, id: string) {
    const t = await this.prisma.task.findFirst({ where: { id, eventId } });
    if (!t) throw new NotFoundException('Task not found');
    return t;
  }
}
