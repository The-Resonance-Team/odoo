import { Controller, Get } from '@nestjs/common';
import { Authenticate, CurrentSession, CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { SessionInfoService } from './session.service';

import type { SessionRecord } from '@nestjs/authentication';
import type { SessionInfo, SessionUser } from './session.types';

/**
 * The session of the web client, in the shape @odoo/app-web reads at startup.
 * Optional authentication like Odoo's session_info: the login page needs it
 * too, and an anonymous caller gets the empty fields instead of a 401.
 */
@ApiTags('session')
@Controller('session')
export class SessionController {
  constructor(private readonly sessions: SessionInfoService) {}

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Get()
  @ApiOperation({ summary: 'The current web session and user' })
  @ApiOkResponse({ description: 'Odoo session_info; user fields are empty when anonymous' })
  getSession(
    @CurrentUser() user: SessionUser | null,
    @CurrentSession() session: SessionRecord | null,
  ): Promise<SessionInfo> {
    return this.sessions.info(user, session);
  }
}
