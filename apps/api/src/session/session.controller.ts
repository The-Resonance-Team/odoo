import { Controller, Get } from '@nestjs/common';
import { CurrentSession, CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

/** What the web client needs to boot a session. */
export interface SessionInfo {
  readonly authenticated: boolean;
  /** The authenticated user, or null on the login page. */
  readonly user: Record<string, unknown> | null;
  /** ISO expiry of the session cookie, or null when anonymous. */
  readonly expiresAt: string | null;
}

/**
 * The session of the web client, in the shape @odoo/app-web reads at startup.
 * Public like Odoo's session_info: the login page needs it too, and the
 * response carries no secret (the cookie token is never stored or returned).
 */
@ApiTags('session')
@Controller('session')
export class SessionController {
  @Public()
  @Can.Anyone()
  @Get()
  @ApiOperation({ summary: 'The current web session and user' })
  @ApiOkResponse({ description: 'The session, anonymous when there is no user' })
  getSession(
    @CurrentUser() user: Record<string, unknown> | null,
    @CurrentSession() session: { readonly expiresAt?: Date } | null,
  ): SessionInfo {
    return {
      authenticated: Boolean(user),
      user: user ?? null,
      expiresAt: session?.expiresAt?.toISOString() ?? null,
    };
  }
}
