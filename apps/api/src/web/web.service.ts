import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { loadAction, loadMenus, translations } from './web.bootstrap';
import { hasGroup } from './web.groups';
import {
  readCompanies,
  readCurrencies,
  searchReadCompanies,
  searchReadCurrencies,
} from './web.orm-readers';

import type { CallKwBody } from './web.types';

/** The web client's RPC surface, delegating to the stateless readers. */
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
   * /web/dataset/call_kw: only the model methods the webclient boot needs.
   * sessionUserId is the authenticated user, when the request has one.
   */
  async callKw(call: CallKwBody, sessionUserId?: bigint): Promise<unknown> {
    const key = `${call.model}.${call.method}`;
    const args = call.args ?? [];
    const kwargs = call.kwargs ?? {};
    // The copied client sends an empty args list and puts the domain in
    // kwargs (core/orm_plugin.js searchRead); Odoo treats a falsy domain as [].
    const domain = (): unknown => {
      const value = args[0] ?? kwargs.domain;
      if (value !== undefined && value !== null && value !== false && !Array.isArray(value)) {
        throw new BadRequestException('domain must be a list');
      }
      return value;
    };
    switch (key) {
      case 'res.users.has_group':
        // Odoo rejects reading another user's groups: the session user wins.
        return hasGroup(this.prisma, sessionUserId ?? args[0], args[1]);
      case 'res.currency.read':
        return readCurrencies(this.prisma, args[0], args[1]);
      case 'res.currency.search_read':
        return searchReadCurrencies(this.prisma, domain(), args[1] ?? kwargs.fields, kwargs);
      case 'res.company.read':
        return readCompanies(this.prisma, args[0], args[1]);
      case 'res.company.search_read':
        return searchReadCompanies(this.prisma, domain(), args[1] ?? kwargs.fields, kwargs);
      default:
        throw new NotFoundException(`${key} is not exposed by the rewrite API yet`);
    }
  }
}
