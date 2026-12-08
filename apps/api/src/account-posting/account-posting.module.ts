import { Module } from '@nestjs/common';

import { AccountPostingService } from './account-posting.service';

/**
 * Internal posting module (ADR 0016). It registers no controller and exposes
 * no HTTP route, and it is intentionally not imported by AppModule in this
 * slice. It needs no database import: the service is policy wiring over the
 * pure addon-account state machine.
 */
@Module({
  providers: [AccountPostingService],
  exports: [AccountPostingService],
})
export class AccountPostingModule {}
