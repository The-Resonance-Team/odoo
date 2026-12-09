import { Module } from '@nestjs/common';

import { HrEmployeeReadService } from './hr-employee-read.service';

/**
 * Internal HR employee read module. It registers no controller and exposes no
 * HTTP route, and is intentionally not imported by AppModule in this slice.
 * PrismaService comes from the global PrismaModule.
 */
@Module({
  providers: [HrEmployeeReadService],
  exports: [HrEmployeeReadService],
})
export class HrEmployeeReadModule {}
