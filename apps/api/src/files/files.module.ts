import { Global, Module } from '@nestjs/common';
import { FileCleanupService } from './file-cleanup.service';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [StorageService, FileCleanupService],
  exports: [StorageService, FileCleanupService],
})
export class FilesModule {}
