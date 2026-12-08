import { Module } from '@nestjs/common';

import { SaleFlowReadService } from './sale-flow-read.service';

/**
 * Internal sale order flow read module. It registers no controller and
 * exposes no HTTP route; PrismaService comes from the global PrismaModule of
 * AppModule, so this module needs no database import. It is intentionally not
 * imported by AppModule in this slice.
 */
@Module({
  providers: [SaleFlowReadService],
  exports: [SaleFlowReadService],
})
export class SaleFlowReadModule {}
