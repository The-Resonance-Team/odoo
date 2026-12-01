import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/** Imported once by AppModule. Child modules must not re-import it. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
