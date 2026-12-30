import { Body, Controller, Get, Param, Post, Query, Res } from '@nestjs/common';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Authenticate, CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { WebService } from './web.service';

import type { NodeResponse } from '@nestjs/platform-node';

import type { BreadcrumbAction, CallKwBody } from './web.types';

/** The id of the session user as the bigint the readers take, when there is one. */
function userIdOf(user: Record<string, unknown> | null): bigint | undefined {
  const id = user?.id;
  if (typeof id === 'bigint') return id;
  if (typeof id === 'number' && Number.isSafeInteger(id)) return BigInt(id);
  if (typeof id === 'string' && /^\d+$/.test(id)) return BigInt(id);
  return undefined;
}

/**
 * The web client bootstrap endpoints of the rewrite: the minimum Odoo's
 * webclient needs to mount (menus, the home action, and a first ORM surface).
 *
 * They are public like Odoo's session_info: the login page needs them too and
 * the anonymous session has no groups. The dispatcher answers the calls the
 * webclient makes at boot and fails loudly for the rest instead of leaving the
 * client in its connection-retry loop.
 */
@ApiTags('web')
@Controller('web')
export class WebController {
  constructor(private readonly web: WebService) {}

  // Odoo 20: addons/web/controllers/webmanifest.py:87 service_worker().
  // The backend registers /web/service-worker.js with scope /odoo on boot.
  @Public()
  @Can.Anyone()
  @Get('service-worker.js')
  @ApiOperation({ summary: "Odoo's backend PWA service worker" })
  serviceWorker(@Res() response: NodeResponse): void {
    const source = readFileSync(resolve(process.cwd(), '../web/web/service_worker.js'));
    response.setHeader('Content-Type', 'text/javascript');
    response.setHeader('Service-Worker-Allowed', '/odoo');
    response.end(source);
  }

  // Optional authentication: the menu tree is filtered by the session user's
  // roles when a cookie is present, and stays the anonymous tree otherwise.
  @Authenticate({ optional: true })
  @Can.Anyone()
  @Post('webclient/load_menus')
  @ApiOperation({ summary: "The web client's menu tree" })
  loadMenus(@CurrentUser() user: Record<string, unknown> | null, @Query('lang') lang?: string) {
    return this.web.loadMenus({ userId: userIdOf(user), language: lang });
  }

  @Public()
  @Can.Anyone()
  @Get('webclient/translations')
  @ApiOperation({ summary: "The web client's translations" })
  translations(@Query('lang') lang?: string) {
    return this.web.translations(lang);
  }

  // The home client action and the offline plugin ping this until it answers.
  @Public()
  @Can.Anyone()
  @Post('webclient/version_info')
  @ApiOperation({ summary: 'The server version the web client pings for' })
  versionInfo() {
    return this.web.versionInfo();
  }

  @Public()
  @Can.Anyone()
  @Post('action/load')
  @ApiOperation({ summary: 'Load one action by id' })
  loadAction(@Body() body: { readonly action_id?: number | string }) {
    return this.web.loadAction(body.action_id ?? '');
  }

  @Public()
  @Can.Anyone()
  @Post('action/load_breadcrumbs')
  @ApiOperation({ summary: 'Load the display names of the breadcrumb actions' })
  loadBreadcrumbs(@Body() body: { readonly actions?: readonly BreadcrumbAction[] }) {
    return this.web.loadBreadcrumbs(body.actions ?? []);
  }

  // Gap: the rewrite has no ir.actions.server runner, so the answer is always
  // Odoo's False for an action that yields no action dict.
  @Public()
  @Can.Anyone()
  @Post('action/run')
  @ApiOperation({ summary: 'Run a server action (not served by the rewrite)' })
  runAction(
    @Body()
    body: { readonly action_id?: number | string; readonly context?: Record<string, unknown> },
  ) {
    return this.web.runAction(body.action_id ?? '', body.context);
  }

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Post('dataset/call_kw')
  @ApiOperation({ summary: 'Odoo call_kw dispatcher' })
  callKw(@Body() body: CallKwBody, @CurrentUser() user: Record<string, unknown> | null) {
    return this.web.callKw(body, userIdOf(user));
  }

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Post('dataset/call_kw/:model/:method')
  @ApiOperation({ summary: 'Odoo call_kw dispatcher (url form)' })
  callKwUrl(
    @Param('model') model: string,
    @Param('method') method: string,
    @Body() body: Omit<CallKwBody, 'model' | 'method'>,
    @CurrentUser() user: Record<string, unknown> | null,
  ) {
    return this.web.callKw({ ...body, model, method }, userIdOf(user));
  }

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Post('dataset/call_button')
  @ApiOperation({ summary: 'Odoo call_button dispatcher' })
  callButton(@Body() body: CallKwBody, @CurrentUser() user: Record<string, unknown> | null) {
    return this.web.callButton(body, userIdOf(user));
  }

  @Authenticate({ optional: true })
  @Can.Anyone()
  @Post('dataset/call_button/:model/:method')
  @ApiOperation({ summary: 'Odoo call_button dispatcher (url form)' })
  callButtonUrl(
    @Param('model') model: string,
    @Param('method') method: string,
    @Body() body: Omit<CallKwBody, 'model' | 'method'>,
    @CurrentUser() user: Record<string, unknown> | null,
  ) {
    return this.web.callButton({ ...body, model, method }, userIdOf(user));
  }
}
