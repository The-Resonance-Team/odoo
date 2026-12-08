import { Module } from '@nestjs/common';

import { TaxRateVersionSplitService } from './tax-rate-version-split.service';

/**
 * Internal tax-rate-version split module. It registers no controller and
 * exposes no HTTP route. It is intentionally not imported by AppModule in
 * this slice: a future trusted internal integration step must import it
 * behind real authorization. PrismaService is provided by the global
 * PrismaModule in AppModule, so this module needs no database import.
 */
@Module({
  providers: [TaxRateVersionSplitService],
  exports: [TaxRateVersionSplitService],
})
export class TaxRateVersionModule {}
