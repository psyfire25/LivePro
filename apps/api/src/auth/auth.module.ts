import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccessService } from './access.service';
import { ClerkAuthGuard } from './auth.guard';
import { TokenVerifierService } from './token-verifier.service';

@Global()
@Module({
  providers: [
    TokenVerifierService,
    AccessService,
    { provide: APP_GUARD, useClass: ClerkAuthGuard },
  ],
  exports: [TokenVerifierService, AccessService],
})
export class AuthModule {}
