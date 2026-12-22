import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { StorageService } from './storage.service';

/** Uploads not confirmed by then were abandoned. */
const ABANDONED_MS = 24 * 3600_000;

/**
 * Deletes stored files nothing points at any more. Call it after anything that
 * can remove a booking. It never throws: files it can't delete keep their row
 * and are tried again next time.
 */
@Injectable()
export class FileCleanupService {
  private readonly logger = new Logger(FileCleanupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async sweep() {
    if (!this.storage.configured) return;
    try {
      const rows = await this.prisma.contractFile.findMany({
        where: {
          OR: [
            { bookingId: null },
            {
              uploadedAt: null,
              createdAt: { lt: new Date(Date.now() - ABANDONED_MS) },
            },
          ],
        },
        select: { id: true, pathname: true },
        take: 500,
      });
      if (!rows.length) return;
      await this.storage.remove(rows.map((r) => r.pathname));
      await this.prisma.contractFile.deleteMany({
        where: { id: { in: rows.map((r) => r.id) } },
      });
    } catch (e) {
      this.logger.warn(`File cleanup will be retried: ${String(e)}`);
    }
  }
}
