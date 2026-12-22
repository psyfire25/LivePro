import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { FileCleanupService } from '../files/file-cleanup.service';
import { StorageService } from '../files/storage.service';
import { CreateContractFileDto } from './dto';

export const MAX_CONTRACT_BYTES = 20 * 1024 * 1024;

/** The type comes from the extension: browsers leave it blank for some files. */
const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  heic: 'image/heic',
};

/** Contract documents on a booking, kept in private storage. */
@Injectable()
export class ContractFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly cleanup: FileCleanupService,
  ) {}

  async start(
    workspaceId: string,
    bookingId: string,
    userId: string,
    dto: CreateContractFileDto,
  ) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, workspaceId },
      select: { id: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    const ext = /\.([a-z0-9]+)$/i.exec(dto.name)?.[1]?.toLowerCase() ?? '';
    const contentType = Object.hasOwn(TYPES, ext) ? TYPES[ext] : undefined;
    if (!contentType) {
      throw new BadRequestException(
        'Contracts can be PDF, Word or image files (PNG, JPG, HEIC)',
      );
    }
    // The name people see is kept as typed; the stored one is plain ASCII.
    const base =
      dto.name
        .slice(0, -(ext.length + 1))
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .slice(0, 80) || 'contract';
    const pathname = `contracts/${workspaceId}/${randomUUID()}/${base}.${ext}`;
    const upload = await this.storage.uploadUrl(
      pathname,
      contentType,
      MAX_CONTRACT_BYTES,
    );
    const file = await this.prisma.contractFile.create({
      data: {
        workspaceId,
        bookingId,
        name: dto.name,
        contentType,
        size: dto.size,
        pathname,
        uploadedById: userId,
      },
    });
    await this.cleanup.sweep();
    return { id: file.id, ...upload };
  }

  /** Lists the file on its booking, once storage confirms it arrived. */
  async complete(workspaceId: string, id: string) {
    const file = await this.find(workspaceId, id);
    const size = await this.storage.size(file.pathname);
    if (size === null) {
      throw new BadRequestException(
        'The file did not arrive. Please upload it again.',
      );
    }
    return this.prisma.contractFile.update({
      where: { id },
      data: { size, uploadedAt: file.uploadedAt ?? new Date() },
      select: {
        id: true,
        name: true,
        size: true,
        contentType: true,
        uploadedAt: true,
      },
    });
  }

  async link(workspaceId: string, id: string) {
    const file = await this.find(workspaceId, id);
    if (!file.uploadedAt) throw new NotFoundException('File not found');
    return { url: await this.storage.downloadUrl(file.pathname) };
  }

  async remove(workspaceId: string, id: string) {
    await this.find(workspaceId, id);
    // Off the booking at once; the sweep deletes the stored file.
    await this.prisma.contractFile.update({
      where: { id },
      data: { bookingId: null },
    });
    await this.cleanup.sweep();
    return { ok: true };
  }

  private async find(workspaceId: string, id: string) {
    const file = await this.prisma.contractFile.findFirst({
      where: { id, workspaceId, bookingId: { not: null } },
    });
    if (!file) throw new NotFoundException('File not found');
    return file;
  }
}
