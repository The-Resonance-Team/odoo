import { Injectable } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { SERVER_VERSION, SERVER_VERSION_INFO } from '../session/session.info';

import { loadAction, loadMenus, translations } from './web.bootstrap';
import { loadBreadcrumbs } from './web.breadcrumbs';
import { callModel } from './web.orm';

import type { BreadcrumbAction, CallKwBody } from './web.types';

/** The web client's RPC surface: bootstrap reads plus the generic model surface. */
@Injectable()
export class WebService {
  constructor(private readonly prisma: PrismaService) {}

  loadMenus(options: { readonly userId?: bigint; readonly language?: string } = {}) {
    return loadMenus(this.prisma, options);
  }

  translations(language?: string) {
    return translations(this.prisma, language);
  }

  loadAction(actionId: number | string, language?: string) {
    return loadAction(this.prisma, actionId, language);
  }

  /** /web/webclient/version_info: the client pings it to know the server is up. */
  versionInfo() {
    return {
      server_version: SERVER_VERSION,
      server_version_info: SERVER_VERSION_INFO,
      server_serie: SERVER_VERSION,
    };
  }

  /**
   * /web/dataset/call_kw: guarded read methods on the allow-listed models.
   * sessionUserId is the authenticated user, when the request has one.
   */
  callKw(call: CallKwBody, sessionUserId?: bigint): Promise<unknown> {
    return callModel(this.prisma, call, sessionUserId);
  }

  /**
   * /web/dataset/call_button: the same dispatch as call_kw. Odoo cleans a
   * returned action dict and answers False for a non-action; the copied
   * client accepts the method result as-is, so it is returned unchanged.
   */
  callButton(call: CallKwBody, sessionUserId?: bigint): Promise<unknown> {
    return this.callKw(call, sessionUserId);
  }

  /** /web/action/load_breadcrumbs: one display name or error per entry. */
  loadBreadcrumbs(actions: readonly BreadcrumbAction[], language?: string) {
    return loadBreadcrumbs(this.prisma, actions, language);
  }

  /**
   * /web/action/run: Odoo answers False when a server action returns no
   * action dict, and for an unknown id. The rewrite has no
   * ir.actions.server runner, so every run is False (a documented Gap).
   */
  runAction(_actionId: number | string, _context?: Readonly<Record<string, unknown>>): false {
    return false;
  }
}
