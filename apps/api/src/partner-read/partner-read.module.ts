import { Module } from '@nestjs/common';

import { PartnerReadService } from './partner-read.service';

/**
 * Internal partner master-data read module. It registers no controller and
 * exposes no HTTP route, and is intentionally not imported by AppModule in
 * this slice. PrismaService comes from the global PrismaModule.
 */
@Module({
  providers: [PartnerReadService],
  exports: [PartnerReadService],
})
export class PartnerReadModule {}
