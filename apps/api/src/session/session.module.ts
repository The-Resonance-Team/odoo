import { Module } from '@nestjs/common';

import { LoginAttempts } from './login-attempts';
import { SessionAuth } from './session.auth';
import { SessionController } from './session.controller';
import { SessionInfoService } from './session.service';
import { PrismaSessionStore } from './session.store';
import { WebSessionController } from './web-session.controller';

@Module({
  controllers: [SessionController, WebSessionController],
  providers: [LoginAttempts, PrismaSessionStore, SessionAuth, SessionInfoService],
})
export class SessionModule {}
