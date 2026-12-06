import { Module } from '@nestjs/common';

import { ProductReadService } from './product-read.service';

/**
 * Internal product master-data read module. It registers no controller and
 * exposes no HTTP route, and is intentionally not imported by AppModule in
 * this slice. PrismaService comes from the global PrismaModule.
 */
@Module({
  providers: [ProductReadService],
  exports: [ProductReadService],
})
export class ProductReadModule {}
