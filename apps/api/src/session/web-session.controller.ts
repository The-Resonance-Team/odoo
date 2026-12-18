import { Body, Controller, Get, HttpCode, Post, UnauthorizedException } from '@nestjs/common';
import {
  CurrentSession,
  CurrentUser,
  PasswordHasher,
  Public,
  SignInService,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, seconds } from '@nestjs/throttler';
import { PrismaService } from '@odoo/pkg-db';

import { LoginAttempts } from './login-attempts';
import { readSessionUser } from './session.auth';
import { SessionInfoService } from './session.service';

import type { SessionRecord } from '@nestjs/authentication';
import type { SessionInfo, SessionUser } from './session.types';

/** Odoo's JSON body of /web/session/authenticate; db is accepted but one database is served. */
export interface AuthenticateBody {
  readonly db?: string;
  readonly login?: string;
  readonly password?: string;
}

export interface LogoutBody {
  readonly redirect?: string;
}

/**
 * A same-origin path only, like Odoo's safe redirect after login/logout.
 * Parsed as a URL because browsers normalize more than a leading // to
 * another origin: /\\evil.example (a backslash) is https://evil.example/.
 * The base is a placeholder: any absolute or protocol-relative value gets a
 * different origin and is dropped, and a matching one is reduced to its path.
 */
export function safeRedirect(value: unknown): string {
  if (typeof value !== 'string') return '/';
  try {
    const url = new URL(value, 'http://same-origin.invalid');
    return url.origin === 'http://same-origin.invalid' ? url.pathname + url.search + url.hash : '/';
  } catch {
    return '/';
  }
}

/**
 * Odoo 20's session routes (addons/web/controllers/session.py), served by
 * @nestjs/authentication: authenticate signs this browser in, logout ends its
 * session.
 */
@ApiTags('session')
@Controller('web/session')
export class WebSessionController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hasher: PasswordHasher,
    private readonly signIn: SignInService,
    private readonly sessions: SessionInfoService,
    private readonly attempts: LoginAttempts,
  ) {}

  @Public()
  @Can.Anyone()
  @Post('authenticate')
  @HttpCode(200)
  // Stricter than the global 100/min: scrypt at ln=17 costs ~134 MiB a try.
  @Throttle({ default: { limit: 5, ttl: seconds(60) } })
  @ApiOperation({ summary: "Sign in with Odoo's db/login/password body" })
  async authenticate(@Body() body: AuthenticateBody): Promise<SessionInfo> {
    const login = typeof body?.login === 'string' ? body.login.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    // Per-account backoff, checked before the hash is computed.
    this.attempts.assertAllowed(login);
    const credentials =
      login === ''
        ? null
        : await this.prisma.client.user.findUnique({
            where: { login },
            select: {
              id: true,
              active: true,
              credential: { select: { password: true, version: true } },
            },
          });
    // verify() hashes a dummy for an unknown login, so the timing does not
    // reveal which logins exist.
    const valid = await this.hasher.verify(password, credentials?.credential?.password);
    if (credentials === null || !valid || credentials.active === false) {
      this.attempts.fail(login);
      throw new UnauthorizedException('Wrong login/password');
    }
    this.attempts.succeed(login);
    if (credentials.credential && this.hasher.needsRehash(credentials.credential.password)) {
      // A rehash is the same password in a new encoding: the version that
      // binds sessions to the credential does not change.
      await this.prisma.client.userCredential.update({
        where: { userId: credentials.id },
        data: { password: await this.hasher.hash(password) },
      });
    }
    const user = await readSessionUser(this.prisma, credentials.id);
    if (user === null) throw new UnauthorizedException('Wrong login/password');
    const issued = await this.signIn.signIn(String(user.id), {
      method: 'password',
      // SessionAuth refuses the session once the credential version moves.
      metadata: { credentialVersion: user.credentialVersion },
    });
    return this.sessions.info(user, issued.session);
  }

  @Public()
  @Can.Anyone()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: "End this browser's session" })
  async logout(@Body() body: LogoutBody = {}): Promise<{ redirect: string }> {
    await this.signIn.signOut();
    // Odoo answers a 303 to /odoo; the SPA needs the target as data to
    // navigate itself, so the route registry bridge reads this field.
    return { redirect: safeRedirect(body?.redirect) };
  }

  @Get('get_session_info')
  @Can.Anyone()
  @ApiOperation({ summary: "Odoo's authenticated session_info read" })
  getSessionInfo(
    @CurrentUser() user: SessionUser | null,
    @CurrentSession() session: SessionRecord | null,
  ): Promise<SessionInfo> {
    return this.sessions.info(user, session);
  }
}
