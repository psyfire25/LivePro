import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateShiftDto, UpdateShiftDto } from './dto/create-shift.dto';
import { CreateStaffingRequestDto } from './dto/create-staffing-request.dto';
import type { StaffingRequestStatus } from './dto/update-staffing-request-status.dto';

const PUBLIC_USER = { id: true, name: true, email: true } as const;

@Injectable()
export class StaffingService {
  constructor(private prisma: PrismaService) {}

  async getRoster(workspaceIds: string[]) {
    const memberIds = await this.prisma.workspaceMember.findMany({
      where: { workspaceId: { in: workspaceIds } },
      select: { userId: true },
      distinct: ['userId'],
    });
    return this.prisma.user.findMany({
      where: { id: { in: memberIds.map((m) => m.userId) } },
      select: {
        ...PUBLIC_USER,
        shifts: {
          where: {
            OR: [
              { event: { workspaceId: { in: workspaceIds } } },
              { eventId: null },
            ],
          },
        },
      },
    });
  }

  /** Shifts the viewer may see: on events in their workspaces, plus their own. */
  async getShifts(q: {
    viewerId: string;
    workspaceIds: string[];
    userId?: string;
    eventId?: string;
  }) {
    return this.prisma.shift.findMany({
      where: {
        userId: q.userId,
        eventId: q.eventId,
        OR: [
          { event: { workspaceId: { in: q.workspaceIds } } },
          { userId: q.viewerId },
        ],
      },
      include: {
        user: { select: PUBLIC_USER },
        event: true,
      },
      orderBy: { startAt: 'asc' },
    });
  }

  async createShift(data: CreateShiftDto) {
    checkTimes(new Date(data.startAt), new Date(data.endAt));
    return this.prisma.shift.create({
      data: {
        userId: data.userId,
        eventId: data.eventId,
        startAt: new Date(data.startAt),
        endAt: new Date(data.endAt),
        role: data.role,
        notes: data.notes,
      },
    });
  }

  async getRequests(workspaceIds: string[]) {
    return this.prisma.staffingRequest.findMany({
      where: { event: { workspaceId: { in: workspaceIds } } },
      include: {
        event: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findRequest(id: string) {
    return this.prisma.staffingRequest.findUnique({
      where: { id },
      select: { id: true, eventId: true },
    });
  }

  setRequestStatus(id: string, status: StaffingRequestStatus) {
    return this.prisma.staffingRequest.update({
      where: { id },
      data: { status },
      include: { event: true },
    });
  }

  async createRequest(data: CreateStaffingRequestDto) {
    return this.prisma.staffingRequest.create({
      data,
    });
  }

  findShift(id: string) {
    return this.prisma.shift.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        eventId: true,
        startAt: true,
        endAt: true,
      },
    });
  }

  async updateShift(id: string, dto: UpdateShiftDto) {
    const existing = await this.prisma.shift.findUniqueOrThrow({
      where: { id },
    });
    const startAt = dto.startAt ? new Date(dto.startAt) : existing.startAt;
    const endAt = dto.endAt ? new Date(dto.endAt) : existing.endAt;
    checkTimes(startAt, endAt);
    return this.prisma.shift.update({
      where: { id },
      data: { startAt, endAt, role: dto.role, notes: dto.notes },
      include: { user: { select: PUBLIC_USER }, event: true },
    });
  }

  async deleteShift(id: string) {
    await this.prisma.shift.delete({ where: { id } });
    return { ok: true };
  }

  async deleteRequest(id: string) {
    await this.prisma.staffingRequest.delete({ where: { id } });
    return { ok: true };
  }
}

function checkTimes(start: Date, end: Date) {
  if (end <= start) {
    throw new BadRequestException('The shift must end after it starts');
  }
}
