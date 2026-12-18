import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { parseExpression } from './web.mappers';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

type ActionRow = Awaited<ReturnType<typeof actionRows>>[number];

async function actionRows(prisma: PrismaService, ids?: readonly bigint[], type?: string) {
  return prisma.client.action.findMany({
    where: {
      ...(ids === undefined ? {} : { id: { in: [...ids] } }),
      ...(type === undefined ? {} : { type }),
    },
    include: {
      window: {
        include: {
          view: { select: { id: true, type: true } },
          searchView: { select: { id: true, type: true } },
          viewModes: { orderBy: { sequence: 'asc' } },
        },
      },
      client: true,
      url: true,
      report: true,
      bindingModel: { select: { id: true, technicalName: true } },
    },
    orderBy: { id: 'asc' },
  });
}

/** The [view_id, view_type] list the action service reads, view_id false when unset. */
function viewsOf(row: ActionRow): (readonly [number | false, string])[] {
  const window = row.window;
  if (window === null) return [];
  if (window.viewModes.length > 0) {
    return window.viewModes.map((mode): [number | false, string] => [
      mode.viewId === null ? false : Number(mode.viewId),
      mode.viewMode,
    ]);
  }
  return window.viewMode
    .split(',')
    .filter(Boolean)
    .map((viewMode): [number | false, string] => [
      window.viewId === null ? false : Number(window.viewId),
      viewMode,
    ]);
}

function actionRecord(row: ActionRow): OrmRecord {
  const name = resolveTranslatedText(row.name) ?? '';
  const record: OrmRecord = {
    id: Number(row.id),
    name,
    display_name: name,
    type: row.type,
    path: row.path ?? false,
    binding_model_id: row.bindingModel
      ? [Number(row.bindingModel.id), row.bindingModel.technicalName]
      : false,
    binding_type: row.bindingType,
    binding_view_types: row.bindingViewTypes ?? false,
    help: resolveTranslatedText(row.help) ?? false,
  };
  const window = row.window;
  if (window !== null) {
    record.res_model = window.modelName;
    record.view_mode = window.viewMode;
    record.views = viewsOf(row);
    record.view_id = window.view ? [Number(window.view.id), window.view.type ?? ''] : false;
    record.search_view_id = window.searchView
      ? [Number(window.searchView.id), window.searchView.type ?? '']
      : false;
    record.domain = parseExpression(window.domain);
    record.context = parseExpression(window.context);
    record.target = window.target ?? 'current';
    record.limit = window.limit ?? 80;
  }
  if (row.client !== null) {
    record.tag = row.client.tag;
    record.target = row.client.target ?? 'current';
    record.context = parseExpression(row.client.context);
    record.params = parseExpression(row.client.paramsStore);
  }
  if (row.url !== null) {
    record.url = row.url.url;
    record.target = row.url.target;
  }
  return record;
}

const BASE_FIELDS = {
  id: { type: 'integer', string: 'ID' },
  name: { type: 'char', string: 'Action Name', required: true },
  display_name: { type: 'char', string: 'Display Name' },
  type: { type: 'char', string: 'Action Type' },
  path: { type: 'char', string: 'Path' },
  binding_model_id: { type: 'many2one', string: 'Binding Model', relation: 'ir.model' },
  binding_type: {
    type: 'selection',
    string: 'Binding Type',
    selection: [
      ['action', 'Action'],
      ['report', 'Report'],
    ],
  },
  binding_view_types: { type: 'char', string: 'Binding View Types' },
  help: { type: 'html', string: 'Action Description' },
} as const;

const WINDOW_FIELDS = {
  res_model: { type: 'char', string: 'Model' },
  view_mode: { type: 'char', string: 'View Mode' },
  views: { type: 'binary', string: 'Views' },
  view_id: { type: 'many2one', string: 'View', relation: 'ir.ui.view' },
  search_view_id: { type: 'many2one', string: 'Search View', relation: 'ir.ui.view' },
  domain: { type: 'char', string: 'Domain' },
  context: { type: 'char', string: 'Context' },
  target: {
    type: 'selection',
    string: 'Target',
    selection: [
      ['current', 'Current Window'],
      ['new', 'New Window'],
      ['inline', 'Inline'],
      ['fullscreen', 'Full Screen'],
      ['main', 'Main'],
    ],
  },
  limit: { type: 'integer', string: 'Limit' },
} as const;

const CLIENT_FIELDS = {
  tag: { type: 'char', string: 'Client Action Tag' },
  target: { type: 'selection', string: 'Target' },
  context: { type: 'char', string: 'Context' },
  params: { type: 'char', string: 'Params' },
} as const;

function actionDescriptor(model: string, type?: string, extraFields = {}): ModelDescriptor {
  return {
    model,
    order: 'name, id',
    fields: { ...BASE_FIELDS, ...extraFields },
    load: async (prisma, ids) =>
      new Map(
        (await actionRows(prisma, ids, type)).map((row) => [row.id, actionRecord(row)] as const),
      ),
  };
}

/** The action models the webclient reads: the polymorphic base and its two common types. */
export const actionModels: readonly ModelDescriptor[] = [
  actionDescriptor('ir.actions.actions'),
  actionDescriptor('ir.actions.act_window', 'ir.actions.act_window', WINDOW_FIELDS),
  actionDescriptor('ir.actions.client', 'ir.actions.client', CLIENT_FIELDS),
];
