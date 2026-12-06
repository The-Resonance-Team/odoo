import { Module } from '@nestjs/common';

import { TaxOptionPolicyService } from './tax-option-policy.service';

/**
 * Internal company tax option policy module (ADR 0012). It registers no
 * controller and exposes no HTTP route; PrismaService comes from the global
 * PrismaModule of AppModule, so this module needs no database import. It is
 * intentionally not imported by AppModule in this slice.
 */
@Module({
  providers: [TaxOptionPolicyService],
  exports: [TaxOptionPolicyService],
})
export class TaxOptionPolicyModule {}
