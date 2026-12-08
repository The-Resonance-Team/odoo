import { Module } from '@nestjs/common';

import { TaxRateVersionController } from './tax-rate-version.controller';
import { TaxRateVersionPolicy } from './tax-rate-version.policy';
import { TaxRateVersionSplitService } from './tax-rate-version-split.service';

/**
 * Tax-rate-version feature module: the first authorized business route
 * (ADR 0016). The controller exposes the existing split service over HTTP,
 * the policy maps each route to a pkg-access capability, and the service
 * keeps its record-level company check. PrismaService is provided by the
 * global PrismaModule in AppModule, so this module needs no database import.
 */
@Module({
  controllers: [TaxRateVersionController],
  providers: [TaxRateVersionSplitService, TaxRateVersionPolicy],
  exports: [TaxRateVersionSplitService],
})
export class TaxRateVersionModule {}
