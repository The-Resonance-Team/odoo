import { Injectable } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { loadAction, loadMenus, translations } from './web.bootstrap';
import { callModel } from './web.orm';

import type { CallKwBody } from './web.types';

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

  /**
   * /web/dataset/call_kw: guarded read methods on the allow-listed models.
   * sessionUserId is the authenticated user, when the request has one.
   */
  callKw(call: CallKwBody, sessionUserId?: bigint): Promise<unknown> {
    return callModel(this.prisma, call, sessionUserId);
  }
}
