import { Module } from '@nestjs/common';

import { MailReadService } from './mail-read.service';

/**
 * Internal mail read module. It registers no controller and exposes no HTTP
 * route, and is intentionally not imported by AppModule in this slice.
 * PrismaService comes from the global PrismaModule.
 */
@Module({
  providers: [MailReadService],
  exports: [MailReadService],
})
export class MailReadModule {}
