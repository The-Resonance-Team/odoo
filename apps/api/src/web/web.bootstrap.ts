import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';
import { groupIdsOf } from './web.groups';
import { parseActionReference, parseExpression, splitXmlid } from './web.mappers';
import { shortTimeFormat } from './web.records';

import type { LanguageParameters, LoadedAction, MenuTree, TranslationsPayload } from './web.types';

const ROOT_MENU_KEY = 'root';
/** The pseudo root is not an ir.ui.menu row; the webclient never displays its name. */
const ROOT_MENU_NAME = 'Odoo';
const DEFAULT_LANGUAGE = 'en_US';
const MENU_MODEL = 'ir.ui.menu';
const ACTION_MODEL_PREFIX = 'ir.actions.';

/** Last-resort English parameters when the database has no en_US language row. */
const FALLBACK_LANGUAGE_PARAMETERS: LanguageParameters = {
  direction: 'ltr',
  date_format: 'MM/dd/yyyy',
  time_format: 'HH:mm:ss',
  short_time_format: 'HH:mm',
  week_start: 7,
  grouping: '[3,0]',
  decimal_point: '.',
  thousands_sep: ',',
};

/**
 * ir.ui.menu.load_menus: every active menu the user can see, keyed by id,
 * plus the pseudo root. Role restrictions are honoured through the group
 * closure; menus whose action record is gone are dropped like Odoo does.
 */
export async function loadMenus(
  prisma: PrismaService,

  options: { readonly userId?: bigint; readonly language?: string } = {},
): Promise<MenuTree> {
  const language = options.language ?? DEFAULT_LANGUAGE;
  const groupIds =
    options.userId === undefined ? new Set<bigint>() : await groupIdsOf(prisma, options.userId);
  const rows = await prisma.client.menu.findMany({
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
    ? await prisma.client.action.findMany({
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
    ? await prisma.client.externalIdentifier.findMany({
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
export async function translations(
  prisma: PrismaService,
  language = DEFAULT_LANGUAGE,
): Promise<TranslationsPayload> {
  const row = await prisma.client.language.findUnique({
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
export async function loadAction(
  prisma: PrismaService,
  actionId: number | string,
  language = DEFAULT_LANGUAGE,
): Promise<LoadedAction> {
  const action = await findAction(prisma, actionId);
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
      ...(action.path ? { path: action.path } : {}),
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
      ...(action.path ? { path: action.path } : {}),
      ...(window.target ? { target: window.target } : {}),
      ...(window.limit ? { limit: window.limit } : {}),
      ...(action.help ? { help: resolveTranslatedText(action.help, language) ?? '' } : {}),
    };
  }
  return { id, type: action.type, name, ...(action.path ? { path: action.path } : {}) };
}

export async function findAction(prisma: PrismaService, actionId: number | string) {
  const include = {
    client: true,
    window: { include: { viewModes: { orderBy: { sequence: 'asc' as const } } } },
  };
  const text = String(actionId);
  if (/^\d+$/.test(text)) {
    return prisma.client.action.findUnique({ where: { id: BigInt(text) }, include });
  }
  const xmlid = splitXmlid(text);
  if (xmlid !== null) {
    const external = await prisma.client.externalIdentifier.findUnique({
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
    return prisma.client.action.findUnique({
      where: { id: external.recordId },
      include,
    });
  }
  return prisma.client.action.findFirst({ where: { path: text }, include });
}
