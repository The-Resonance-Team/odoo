import { Module } from '@nestjs/common';

import { CrmLeadReadService } from './crm-lead-read.service';

/**
 * Internal CRM lead read module. It registers no controller and exposes no
 * HTTP route, and is intentionally not imported by AppModule in this slice.
 * PrismaService comes from the global PrismaModule.
 */
@Module({
  providers: [CrmLeadReadService],
  exports: [CrmLeadReadService],
})
export class CrmLeadReadModule {}
