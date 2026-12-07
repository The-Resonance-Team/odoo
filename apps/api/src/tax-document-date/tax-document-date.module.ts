import { Module } from '@nestjs/common';

import { TaxDocumentDateService } from './tax-document-date.service';

/**
 * Internal tax document date module. It registers no controller and exposes
 * no HTTP route. It is intentionally not imported by AppModule in this
 * slice: a future trusted internal integration step must import it behind
 * real authorization. PrismaService is provided by the global PrismaModule
 * in AppModule, so this module needs no database import.
 */
@Module({
  providers: [TaxDocumentDateService],
  exports: [TaxDocumentDateService],
})
export class TaxDocumentDateModule {}
