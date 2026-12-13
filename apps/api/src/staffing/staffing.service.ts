import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateShiftDto } from './dto/create-shift.dto';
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
}
