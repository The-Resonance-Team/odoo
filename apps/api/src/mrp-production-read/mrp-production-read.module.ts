import { Module } from '@nestjs/common';

import { MrpProductionReadService } from './mrp-production-read.service';

/**
 * Internal manufacturing order read module. It registers no controller and
 * exposes no HTTP route, and is intentionally not imported by AppModule in
 * this slice. PrismaService comes from the global PrismaModule.
 */
@Module({
  providers: [MrpProductionReadService],
  exports: [MrpProductionReadService],
})
export class MrpProductionReadModule {}
