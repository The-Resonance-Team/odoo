import { Module } from '@nestjs/common';

import { AnalyticReadService } from './analytic-read.service';

/**
 * Internal analytic master-data read module. It registers no controller and
 * exposes no HTTP route, and is intentionally not imported by AppModule in
 * this slice. PrismaService comes from the global PrismaModule.
 */
@Module({
  providers: [AnalyticReadService],
  exports: [AnalyticReadService],
})
export class AnalyticReadModule {}
