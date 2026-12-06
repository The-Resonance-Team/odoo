import { Module } from '@nestjs/common';

import { TaxDocumentComputeService } from './tax-document-compute.service';

/**
 * Internal document-to-compute module. It registers no controller and
 * exposes no HTTP route. It is intentionally not imported by AppModule in
 * this slice: a future trusted internal integration step must import it
 * behind real authorization. PrismaService is provided by the global
 * PrismaModule in AppModule, so this module needs no database import.
 */
@Module({
  providers: [TaxDocumentComputeService],
  exports: [TaxDocumentComputeService],
})
export class TaxDocumentComputeModule {}
