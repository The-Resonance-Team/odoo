import { Module } from '@nestjs/common';

import { SessionAuth } from './session.auth';
import { SessionController } from './session.controller';
import { SessionInfoService } from './session.service';
import { WebSessionController } from './web-session.controller';

@Module({
  controllers: [SessionController, WebSessionController],
  providers: [SessionAuth, SessionInfoService],
})
export class SessionModule {}
