import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';
import { matchesDomain, parseActionReference, toFieldList, toIdList } from './web.mappers';

import type {
  CallKwBody,
  LanguageParameters,
  LoadedAction,
  MenuTree,
  OrmRecord,
  TranslationsPayload,
} from './web.types';

const ROOT_MENU_KEY = 'root';
/** The pseudo root is not an ir.ui.menu row; the webclient never displays its name. */
const ROOT_MENU_NAME = 'Odoo';
const DEFAULT_LANGUAGE = 'en_US';
const MENU_MODEL = 'ir.ui.menu';
const GROUP_MODEL = 'res.groups';
const ACTION_MODEL_PREFIX = 'ir.actions.';

/** Last-resort English parameters when the database has no en_US language row. */
const FALLBACK_LANGUAGE_PARAMETERS: LanguageParameters = {
  direction: 'ltr',
  date_format: 'MM/dd/yyyy',
  time_format: 'HH:mm:ss',
  short_time_format: 'HH:mm',
  week_start: 7,
  grouping: ',',
  decimal_point: '.',
  thousands_sep: ',',
};

/** Split a fully qualified external id into module and name (first dot). */
function splitXmlid(xmlid: string): { readonly module: string; readonly name: string } | null {
  const dot = xmlid.indexOf('.');
  if (dot <= 0 || dot === xmlid.length - 1) return null;
  return { module: xmlid.slice(0, dot), name: xmlid.slice(dot + 1) };
}

/** Odoo ids arrive as numbers, strings or bigints. */
function toId(value: unknown): bigint | null {
  if (typeof value === 'bigint' && value > 0n) return value;
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return BigInt(value);
  if (typeof value === 'string' && /^\d+$/.test(value) && value !== '0') return BigInt(value);
  return null;
}

/** Odoo strings fields hold Python literals; JSON works when the stored value is JSON. */
function parseExpression(value: string | null): unknown {
  if (value === null || value === '') return false;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function decimalPlacesOf(rounding: unknown): number {
  const value = rounding === null || rounding === undefined ? 0.01 : Number(rounding);
  return value > 0 && value < 1 ? Math.ceil(Math.log10(1 / value)) : 0;
}

function shortTimeFormat(timeFormat: string): string {
  return timeFormat.replace(/:?%S/, '');
}

function sortable(value: unknown): string | number {
  const item = Array.isArray(value) ? value[0] : value;
  if (typeof item === 'number') return item;
  if (typeof item === 'bigint') return Number(item);
  return String(item ?? '');
}

/** Apply Odoo's order string ('name asc, id desc') to already loaded records. */
function orderRecords(records: readonly OrmRecord[], order: unknown): OrmRecord[] {
  const sorted = [...records];
  if (typeof order !== 'string' || order.trim() === '') {
    return sorted.sort((left, right) => Number(left.id) - Number(right.id));
  }
  const terms = order.split(',').map((term) => {
    const [field, direction] = term.trim().split(/\s+/);
    return { field, direction: direction?.toLowerCase() === 'desc' ? -1 : 1 };
  });
  return sorted.sort((left, right) => {
    for (const { field, direction } of terms) {
      const a = sortable(left[field]);
      const b = sortable(right[field]);
      if (a < b) return -1 * direction;
      if (a > b) return 1 * direction;
    }
    return 0;
  });
}

function paginate(records: readonly OrmRecord[], limit: unknown, offset: unknown): OrmRecord[] {
  const start = typeof offset === 'number' && offset >= 0 ? offset : 0;
  const take = typeof limit === 'number' && limit > 0 ? limit : undefined;
  return take === undefined ? records.slice(start) : records.slice(start, start + take);
}

/** Project one record on the requested fields, failing loudly on unexposed ones. */
function project(
  record: OrmRecord,
  fields: readonly string[] | undefined,
  model: string,
): OrmRecord {
  if (fields === undefined) return record;
  const result: OrmRecord = { id: record.id };
  for (const field of fields) {
    if (!(field in record)) {
      throw new NotFoundException(`${model}.${field} is not exposed by the rewrite API yet`);
    }
    result[field] = record[field];
  }
  return result;
}

/**
 * The web client bootstrap, read from the database: menus, one action, the
 * English language parameters, and the first ORM surface (group membership and
 * company/currency reference reads).
 *
 * The Odoo reference semantics are followed where the rewrite has the data;
 * gaps (multi-company rate selection, record rules, translated term catalogs)
 * are named in the method comments instead of being silently approximated.
 */
@Injectable()
export class WebService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * ir.ui.menu.load_menus: every active menu the user can see, keyed by id,
   * plus the pseudo root. Role restrictions are honoured through the group
   * closure; menus whose action record is gone are dropped like Odoo does.
   */
  async loadMenus(
    options: { readonly userId?: bigint; readonly language?: string } = {},
  ): Promise<MenuTree> {
    const language = options.language ?? DEFAULT_LANGUAGE;
    const groupIds =
      options.userId === undefined ? new Set<bigint>() : await this.groupIdsOf(options.userId);
    const rows = await this.prisma.client.menu.findMany({
      where: { active: { not: false } },
      select: {
        id: true,
        name: true,
        parentId: true,
        actionReference: true,
        roles: { select: { roleId: true } },
      },
      orderBy: [{ sequence: 'asc' }, { id: 'asc' }],
    });

    const roleVisible = rows.filter(
      (row) => row.roles.length === 0 || row.roles.some((role) => groupIds.has(role.roleId)),
    );
    const references = new Map<bigint, { model: string; id: bigint }>();
    for (const row of roleVisible) {
      const reference = parseActionReference(row.actionReference);
      if (reference) references.set(row.id, reference);
    }
    const actionIds = [...new Set([...references.values()].map((reference) => reference.id))];
    const actions = actionIds.length
      ? await this.prisma.client.action.findMany({
          where: { id: { in: actionIds } },
          select: { id: true },
        })
      : [];
    const existingActions = new Set(actions.map((action) => action.id));
    const visible = roleVisible.filter((row) => {
      const reference = references.get(row.id);
      return reference === undefined || existingActions.has(reference.id);
    });

    const childrenByParent = new Map<bigint | null, bigint[]>();
    for (const row of visible) {
      const siblings = childrenByParent.get(row.parentId) ?? [];
      siblings.push(row.id);
      childrenByParent.set(row.parentId, siblings);
    }
    const appIds = new Map<bigint, bigint>();
    const assignApp = (appId: bigint, menuId: bigint): void => {
      if (appIds.has(menuId)) return;
      appIds.set(menuId, appId);
      for (const childId of childrenByParent.get(menuId) ?? []) assignApp(appId, childId);
    };
    for (const rootId of childrenByParent.get(null) ?? []) assignApp(rootId, rootId);

    const visibleIds = [...appIds.keys()];
    const xmlidRows = visibleIds.length
      ? await this.prisma.client.externalIdentifier.findMany({
          where: { modelName: MENU_MODEL, recordId: { in: visibleIds } },
          select: { module: true, name: true, recordId: true },
        })
      : [];
    const xmlids = new Map(
      xmlidRows.map((row) => [
        row.recordId,
        row.module === '' ? row.name : `${row.module}.${row.name}`,
      ]),
    );

    const tree: MenuTree = {
      [ROOT_MENU_KEY]: {
        id: ROOT_MENU_KEY,
        name: ROOT_MENU_NAME,
        children: (childrenByParent.get(null) ?? []).map(Number),
        appID: null,
        actionID: null,
        xmlid: null,
      },
    };
    for (const row of visible) {
      const appId = appIds.get(row.id);
      if (appId === undefined) continue;
      const reference = references.get(row.id);
      tree[String(row.id)] = {
        id: Number(row.id),
        name: resolveTranslatedText(row.name, language) ?? '',
        children: (childrenByParent.get(row.id) ?? []).map(Number),
        appID: Number(appId),
        actionID: reference === undefined ? null : Number(reference.id),
        xmlid: xmlids.get(row.id) ?? null,
      };
    }
    return tree;
  }

  /**
   * /web/webclient/translations for one language. The term catalog is empty
   * (English source terms are the only ones the rewrite has), the language
   * parameters come from res.lang when the row exists.
   */
  async translations(language = DEFAULT_LANGUAGE): Promise<TranslationsPayload> {
    const row = await this.prisma.client.language.findUnique({
      where: { code: language },
      select: {
        direction: true,
        dateFormat: true,
        timeFormat: true,
        weekStart: true,
        grouping: true,
        decimalPoint: true,
        thousandsSeparator: true,
      },
    });
    const parameters: LanguageParameters = row
      ? {
          direction: row.direction,
          date_format: row.dateFormat,
          time_format: row.timeFormat,
          short_time_format: shortTimeFormat(row.timeFormat),
          week_start: Number(row.weekStart) || 7,
          grouping: row.grouping,
          decimal_point: row.decimalPoint,
          thousands_sep: row.thousandsSeparator ?? '',
        }
      : FALLBACK_LANGUAGE_PARAMETERS;
    return { hash: '', modules: {}, multi_lang: false, lang_parameters: parameters };
  }

  /**
   * /web/action/load by numeric id, external id or path. Client actions keep
   * the exact four-field shape the home action had; window actions carry the
   * views/domain/context the view controller reads.
   */
  async loadAction(actionId: number | string, language = DEFAULT_LANGUAGE): Promise<LoadedAction> {
    const action = await this.findAction(actionId);
    // Odoo's action service fails on a missing action too; a null here would
    // surface later as an obscure client error.
    if (action === null) throw new NotFoundException(`No action ${String(actionId)}`);
    const name = resolveTranslatedText(action.name, language) ?? '';
    const id = Number(action.id);
    const client = action.client;
    if (client !== null) {
      return {
        id,
        type: action.type,
        tag: client.tag,
        name,
        ...(client.target ? { target: client.target } : {}),
        ...(client.context && client.context !== '{}'
          ? { context: parseExpression(client.context) }
          : {}),
        ...(client.paramsStore ? { params: parseExpression(client.paramsStore) } : {}),
      };
    }
    const window = action.window;
    if (window !== null) {
      const viewModes: (number | false | string)[][] = window.viewModes.length
        ? window.viewModes.map((mode) => [
            mode.viewId === null ? false : Number(mode.viewId),
            mode.viewMode,
          ])
        : window.viewMode
            .split(',')
            .filter(Boolean)
            .map((mode) => [window.viewId === null ? false : Number(window.viewId), mode]);
      return {
        id,
        type: action.type,
        name,
        res_model: window.modelName,
        view_mode: window.viewMode,
        views: viewModes,
        domain: parseExpression(window.domain),
        context: parseExpression(window.context),
        ...(window.target ? { target: window.target } : {}),
        ...(window.limit ? { limit: window.limit } : {}),
        ...(action.help ? { help: resolveTranslatedText(action.help, language) ?? '' } : {}),
      };
    }
    return { id, type: action.type, name };
  }

  /** /web/dataset/call_kw: only the model methods the webclient boot needs. */
  async callKw(call: CallKwBody): Promise<unknown> {
    const key = `${call.model}.${call.method}`;
    const args = call.args ?? [];
    const kwargs = call.kwargs ?? {};
    switch (key) {
      case 'res.users.has_group':
        return this.hasGroup(args[0], args[1]);
      case 'res.currency.read':
        return this.readCurrencies(args[0], args[1]);
      case 'res.currency.search_read':
        return this.searchReadCurrencies(args[0], args[1] ?? kwargs.fields, kwargs);
      case 'res.company.read':
        return this.readCompanies(args[0], args[1]);
      case 'res.company.search_read':
        return this.searchReadCompanies(args[0], args[1] ?? kwargs.fields, kwargs);
      default:
        throw new NotFoundException(`${key} is not exposed by the rewrite API yet`);
    }
  }

  /**
   * res.users.has_group(user_id, 'module.group'): direct groups plus the
   * transitive implied groups, resolved through ir.model.data. The
   * base.group_no_one debug exception is not modelled (no debug context yet).
   */
  async hasGroup(userId: unknown, groupExternalId: unknown): Promise<boolean> {
    if (typeof groupExternalId !== 'string') return false;
    const xmlid = splitXmlid(groupExternalId);
    const id = toId(userId);
    if (xmlid === null || id === null) return false;
    const user = await this.prisma.client.user.findUnique({ where: { id }, select: { id: true } });
    if (user === null) return false;
    const external = await this.prisma.client.externalIdentifier.findUnique({
      where: { module_name: xmlid },
      select: { modelName: true, recordId: true },
    });
    if (external === null || external.modelName !== GROUP_MODEL || external.recordId === null) {
      return false;
    }
    const groups = await this.groupIdsOf(id);
    return groups.has(external.recordId);
  }

  /** Explicit res.groups memberships closed over res.groups.implied_ids. */
  private async groupIdsOf(userId: bigint): Promise<Set<bigint>> {
    const direct = await this.prisma.client.userRole.findMany({
      where: { userId },
      select: { roleId: true },
    });
    const groups = new Set(direct.map((row) => row.roleId));
    let frontier = [...groups];
    while (frontier.length > 0) {
      const implied = await this.prisma.client.roleInheritance.findMany({
        where: { roleId: { in: frontier } },
        select: { impliedRoleId: true },
      });
      frontier = [];
      for (const row of implied) {
        if (groups.has(row.impliedRoleId)) continue;
        groups.add(row.impliedRoleId);
        frontier.push(row.impliedRoleId);
      }
    }
    return groups;
  }

  private async findAction(actionId: number | string) {
    const include = {
      client: true,
      window: { include: { viewModes: { orderBy: { sequence: 'asc' as const } } } },
    };
    const text = String(actionId);
    if (/^\d+$/.test(text)) {
      return this.prisma.client.action.findUnique({ where: { id: BigInt(text) }, include });
    }
    const xmlid = splitXmlid(text);
    if (xmlid !== null) {
      const external = await this.prisma.client.externalIdentifier.findUnique({
        where: { module_name: xmlid },
        select: { modelName: true, recordId: true },
      });
      if (
        external?.recordId === null ||
        external?.recordId === undefined ||
        !external.modelName.startsWith(ACTION_MODEL_PREFIX)
      ) {
        return null;
      }
      return this.prisma.client.action.findUnique({
        where: { id: external.recordId },
        include,
      });
    }
    return this.prisma.client.action.findFirst({ where: { path: text }, include });
  }

  private async readCurrencies(idsValue: unknown, fieldsValue: unknown): Promise<OrmRecord[]> {
    const ids = toIdList(idsValue);
    const records = await this.currencyRecords(ids);
    const fields = toFieldList(fieldsValue);
    return ids.flatMap((id) => {
      const record = records.get(id);
      return record === undefined ? [] : [project(record, fields, 'res.currency')];
    });
  }

  private async searchReadCurrencies(
    domain: unknown,
    fieldsValue: unknown,
    kwargs: Readonly<Record<string, unknown>>,
  ): Promise<OrmRecord[]> {
    const records = [...(await this.currencyRecords(undefined)).values()].filter((record) =>
      matchesDomain(record, domain),
    );
    const fields = toFieldList(fieldsValue);
    return paginate(orderRecords(records, kwargs.order), kwargs.limit, kwargs.offset).map(
      (record) => project(record, fields, 'res.currency'),
    );
  }

  private async currencyRecords(ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await this.prisma.client.currency.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
    });
    const scope = ids === undefined ? rows.map((row) => row.id) : [...ids];
    if (scope.length === 0) return new Map();
    const rates = await this.prisma.client.currencyRate.findMany({
      where: { currencyId: { in: scope } },
      select: { currencyId: true, rate: true, effectiveDate: true },
      orderBy: [{ currencyId: 'asc' }, { effectiveDate: 'desc' }],
    });
    const latestRate = new Map<bigint, { rate: number; date: string }>();
    for (const rate of rates) {
      if (latestRate.has(rate.currencyId)) continue;
      latestRate.set(rate.currencyId, {
        rate: rate.rate === null ? 1 : Number(rate.rate),
        date: formatDate(rate.effectiveDate),
      });
    }
    return new Map(
      rows.map((row) => {
        const latest = latestRate.get(row.id);
        const rate = latest?.rate ?? 1;
        const digits = row.decimalPlaces ?? decimalPlacesOf(row.rounding);
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.code,
          code: row.code,
          symbol: row.symbol,
          full_name: row.fullName,
          active: row.active ?? true,
          position: row.position,
          rounding: row.rounding === null ? 0.01 : Number(row.rounding),
          decimal_places: digits,
          digits: [69, digits],
          iso_numeric: row.isoNumeric,
          unit_label: resolveTranslatedText(row.unitLabel),
          subunit_label: resolveTranslatedText(row.subunitLabel),
          rate,
          inverse_rate: rate === 0 ? 1 : 1 / rate,
          rate_date: latest?.date ?? null,
        };
        return [row.id, record];
      }),
    );
  }

  private async readCompanies(idsValue: unknown, fieldsValue: unknown): Promise<OrmRecord[]> {
    const ids = toIdList(idsValue);
    const records = await this.companyRecords(ids);
    const fields = toFieldList(fieldsValue);
    return ids.flatMap((id) => {
      const record = records.get(id);
      return record === undefined ? [] : [project(record, fields, 'res.company')];
    });
  }

  private async searchReadCompanies(
    domain: unknown,
    fieldsValue: unknown,
    kwargs: Readonly<Record<string, unknown>>,
  ): Promise<OrmRecord[]> {
    const records = [...(await this.companyRecords()).values()].filter((record) =>
      matchesDomain(record, domain),
    );
    const fields = toFieldList(fieldsValue);
    return paginate(orderRecords(records, kwargs.order), kwargs.limit, kwargs.offset).map(
      (record) => project(record, fields, 'res.company'),
    );
  }

  private async companyRecords(ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await this.prisma.client.company.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      include: {
        currency: { select: { id: true, code: true } },
        partner: {
          select: {
            id: true,
            name: true,
            country: { select: { id: true, name: true } },
          },
        },
        parent: { select: { id: true, name: true } },
        children: { select: { id: true }, orderBy: { id: 'asc' } },
      },
    });
    return new Map(
      rows.map((row) => {
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          active: row.active ?? true,
          sequence: row.sequence,
          currency_id: row.currency ? [Number(row.currency.id), row.currency.code] : false,
          partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
          parent_id: row.parent ? [Number(row.parent.id), row.parent.name] : false,
          child_ids: row.children.map((child) => Number(child.id)),
          country_id:
            row.partner?.country === null || row.partner?.country === undefined
              ? false
              : [
                  Number(row.partner.country.id),
                  resolveTranslatedText(row.partner.country.name) ?? '',
                ],
          email: row.email,
          phone: row.phone,
        };
        return [row.id, record];
      }),
    );
  }
}
