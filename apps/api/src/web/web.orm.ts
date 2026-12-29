import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { loadAction } from './web.bootstrap';
import { hasGroup, hasGroups } from './web.groups';
import { fieldsGet, projectFields, validateFields } from './web.fields';
import { toIdList, UnsupportedDomainError } from './web.mappers';
import { allCurrencies, installedLanguages, lazySessionInfo } from './web.methods';
import { formattedReadGroup, formattedReadGroupingSets } from './web.formatted.group';
import { readProgressBar } from './web.progress';
import { isRecord } from './web.read.group';
import { webReadGroup } from './web.read.group.open';
import {
  domainOf,
  matchingRecords,
  nameSearch,
  webNameSearch,
  webRead,
  webSearchRead,
} from './web.orm.reads';
import { exposedModelNames, modelDescriptor } from './web.models';
import { availableModels, displayNameFor } from './web.models.model';
import { orderRecords, paginate } from './web.records';
import { getViews } from './web.views';
import { copy, create, nameCreate, unlink, webSave, write } from './web.writes';
import { sanitizeOnchangeValues } from './web.writes.values';

import type { ModelDescriptor } from './web.models';
import type { CallKwBody, OrmRecord } from './web.types';

async function userContextGet(
  prisma: PrismaService,
  sessionUserId?: bigint,
): Promise<Record<string, unknown>> {
  if (sessionUserId === undefined) {
    return { uid: null, lang: null, tz: null, allowed_company_ids: [] };
  }
  const row = await prisma.client.user.findUnique({
    where: { id: sessionUserId },
    select: {
      id: true,
      defaultCompanyId: true,
      partner: { select: { language: true, timezone: true } },
      companies: { select: { companyId: true } },
    },
  });
  if (row === null) return { uid: null, lang: null, tz: null, allowed_company_ids: [] };
  const companyIds = new Set<bigint>([
    row.defaultCompanyId,
    ...row.companies.map((m) => m.companyId),
  ]);
  return {
    uid: Number(row.id),
    lang: row.partner.language ?? null,
    tz: row.partner.timezone ?? null,
    allowed_company_ids: [...companyIds].map(Number),
  };
}

/** The read methods the generic surface serves on every allow-listed model. */
const READ_METHODS: readonly string[] = [
  'default_get',
  'name_get',
  'check_access_rights',
  'get_metadata',
  'read',
  'search',
  'search_read',
  'search_count',
  'fields_get',
  'name_search',
  'get_views',
  'web_read',
  'web_search_read',
  'web_read_group',
  'formatted_read_group',
  'formatted_read_grouping_sets',
  'read_progress_bar',
  'action_get',
  'get_formview_id',
  'get_record_default_action',
  'web_name_search',
];

/** Odoo's orm_plugin UPDATE_METHODS plus the other model methods that write. */
const WRITE_METHODS = new Set([
  'create',
  'write',
  'unlink',
  'web_unlink',
  'web_save',
  'web_save_offline',
  'web_save_multi',
  'action_archive',
  'action_unarchive',
  'copy',
  'name_create',
  'toggle_active',
  'web_resequence',
]);

/** The write methods served on a model whose descriptor has a write surface. */
const SERVED_WRITE_METHODS = new Set([
  'create',
  'write',
  'unlink',
  'web_unlink',
  'web_save',
  'name_create',
  'copy',
  'action_archive',
  'action_unarchive',
  'toggle_active',
]);

async function readRecords(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  idsValue: unknown,
  fieldsValue: unknown,
): Promise<OrmRecord[]> {
  const ids = toIdList(idsValue);
  validateFields(fieldsValue, descriptor.fields, descriptor.model);
  if (ids.length === 0) return [];
  const records = await descriptor.load(prisma, ids);
  return ids.flatMap((id) => {
    const record = records.get(id);
    if (record === undefined) return [];
    return [projectFields(record, fieldsValue, descriptor.fields, descriptor.model)];
  });
}

async function searchRead(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<OrmRecord[]> {
  const fieldsValue = args[1] ?? kwargs.fields;
  validateFields(fieldsValue, descriptor.fields, descriptor.model);
  const records = await matchingRecords(prisma, descriptor, domainOf(args, kwargs), kwargs.context);
  const ordered = orderRecords(records, args[4] ?? kwargs.order ?? descriptor.order);
  const page = paginate(ordered, args[3] ?? kwargs.limit, args[2] ?? kwargs.offset);
  return page.map((record) =>
    projectFields(record, fieldsValue, descriptor.fields, descriptor.model),
  );
}

async function searchRecords(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<number[]> {
  const records = await matchingRecords(prisma, descriptor, domainOf(args, kwargs), kwargs.context);
  const ordered = orderRecords(records, args[3] ?? kwargs.order ?? descriptor.order);
  const page = paginate(ordered, args[2] ?? kwargs.limit, args[1] ?? kwargs.offset);
  return page.map((record) => Number(record.id));
}

async function searchCount(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<number> {
  const records = await matchingRecords(prisma, descriptor, domainOf(args, kwargs), kwargs.context);
  const limit = args[1] ?? kwargs.limit;
  return typeof limit === 'number' && limit > 0 ? Math.min(records.length, limit) : records.length;
}

/**
 * /web/dataset/call_kw for the allow-listed models: five generic read methods
 * plus get_views and the model-specific reads the webclient makes at boot.
 * Unknown models, write methods and unknown methods are 4xx, never a silent
 * empty result.
 */
export async function callModel(
  prisma: PrismaService,
  call: CallKwBody,
  sessionUserId?: bigint,
): Promise<unknown> {
  const model = typeof call.model === 'string' ? call.model : '';
  const method = typeof call.method === 'string' ? call.method : '';
  const descriptor = modelDescriptor(model);
  if (descriptor === undefined) {
    throw new NotFoundException(
      `Model ${model || '(none)'} is not exposed by the rewrite API; exposed models: ${exposedModelNames().join(', ')}`,
    );
  }
  const args = Array.isArray(call.args) ? call.args : [];
  const kwargs = call.kwargs ?? {};
  if (method === 'onchange') {
    // Minimal safe echo: return sanitized incoming values for known writable
    // scalar/many2one fields. No recomputation/defaults/onchange handlers.
    // Gap: docs/diff/web-write.md.
    const rawValues = isRecord(args[0])
      ? args[0]
      : isRecord(args[1])
        ? args[1]
        : isRecord(kwargs.values)
          ? kwargs.values
          : {};
    return { value: sanitizeOnchangeValues(descriptor, rawValues), warning: false };
  }
  if (WRITE_METHODS.has(method)) {
    if (descriptor.writes === undefined) {
      throw new BadRequestException(
        `${model}.${method} writes data; ${model} is read-only in the rewrite model API`,
      );
    }
    if (!SERVED_WRITE_METHODS.has(method)) {
      throw new BadRequestException(
        `${model}.${method} is not served by the rewrite model API; write methods: ${[...SERVED_WRITE_METHODS].join(', ')}`,
      );
    }
    switch (method) {
      case 'create':
        return await create(prisma, descriptor, args[0], sessionUserId);
      case 'write':
        return await write(prisma, descriptor, args[0], args[1], sessionUserId);
      case 'unlink':
      case 'web_unlink':
        return await unlink(prisma, descriptor, args[0], sessionUserId);
      case 'name_create':
        return await nameCreate(prisma, descriptor, args[0], sessionUserId);
      case 'copy':
        return await copy(prisma, descriptor, args[0], args[1], sessionUserId);
      case 'web_save':
        return await webSave(
          prisma,
          descriptor,
          args[0],
          args[1],
          kwargs.specification ?? args[2],
          sessionUserId,
          kwargs.next_id ?? args[3],
        );
      case 'action_archive':
        return await write(
          prisma,
          descriptor,
          args[0] ?? (Array.isArray(kwargs.ids) ? kwargs.ids : []),
          { active: false },
          sessionUserId,
        );
      case 'action_unarchive':
        return await write(
          prisma,
          descriptor,
          args[0] ?? (Array.isArray(kwargs.ids) ? kwargs.ids : []),
          { active: true },
          sessionUserId,
        );
      case 'toggle_active': {
        const ids = toIdList(args[0] ?? (Array.isArray(kwargs.ids) ? kwargs.ids : []));
        if (ids.length === 0) return true;
        const records = await descriptor.load(prisma, ids);
        const activeIds = ids.filter((id) => records.get(id)?.active === true);
        const inactiveIds = ids.filter((id) => records.get(id)?.active !== true);
        if (inactiveIds.length > 0)
          await write(prisma, descriptor, inactiveIds, { active: true }, sessionUserId);
        if (activeIds.length > 0)
          await write(prisma, descriptor, activeIds, { active: false }, sessionUserId);
        return true;
      }
      default:
        throw new BadRequestException(`${model}.${method} is not served by the rewrite model API`);
    }
  }
  try {
    if (model === 'res.users' && (method === 'has_group' || method === 'has_groups')) {
      // Odoo rejects reading another user's groups: the session user wins.
      const groupArg =
        args.length >= 2
          ? args[1]
          : args.length === 1
            ? args[0]
            : (kwargs.group_ext_id ?? kwargs.ext_id ?? kwargs.group ?? kwargs.groups ?? null);
      const userId = sessionUserId ?? (args.length >= 2 ? args[0] : undefined);
      if (method === 'has_groups') return await hasGroups(prisma, userId, groupArg);
      return await hasGroup(prisma, userId, groupArg);
    }
    if (model === 'res.users' && method === 'context_get') {
      return await userContextGet(prisma, sessionUserId);
    }
    if (model === 'res.currency' && method === 'get_all_currencies') {
      return await allCurrencies(prisma);
    }
    if (model === 'res.lang' && method === 'get_installed') {
      return await installedLanguages(prisma);
    }
    if (model === 'ir.http' && method === 'lazy_session_info') {
      return await lazySessionInfo(prisma, sessionUserId);
    }
    if (model === 'ir.model' && method === 'display_name_for') {
      return await displayNameFor(prisma, args[0]);
    }
    if (model === 'ir.model' && method === 'get_available_models') {
      return await availableModels(prisma);
    }
    if (method === 'web_read') {
      // orm_plugin.webRead: ids positional, the specification in kwargs.
      return await webRead(prisma, descriptor, args[0], kwargs.specification ?? args[1]);
    }
    if (method === 'web_search_read') {
      // orm_plugin.webSearchRead: every argument in kwargs.
      return await webSearchRead(prisma, descriptor, args, kwargs);
    }
    if (method === 'web_read_group') {
      // orm_plugin.webReadGroup: grouped data for list and kanban views.
      return await webReadGroup(prisma, descriptor, args, kwargs);
    }
    if (method === 'formatted_read_group') {
      // orm_plugin.formattedReadGroup: graph and kanban progress bars.
      return await formattedReadGroup(prisma, descriptor, args, kwargs);
    }
    if (method === 'formatted_read_grouping_sets') {
      // orm_plugin.formattedReadGroupingSets: the pivot view.
      return await formattedReadGroupingSets(prisma, descriptor, args, kwargs);
    }
    if (method === 'read_progress_bar') {
      // The kanban progress bar counts per column and state.
      return await readProgressBar(prisma, descriptor, args, kwargs);
    }
    if (method === 'web_name_search') {
      // The autocomplete's structured name search.
      return await webNameSearch(prisma, descriptor, args, kwargs);
    }
    if (model === 'res.users' && method === 'action_get') {
      // res_users.py action_get: the user menu's preferences action.
      return await loadAction(prisma, 'base.action_res_users_my');
    }
    if (method === 'get_formview_id') {
      // No addon overrides it in the rewrite scope (ir_ui_view.py returns False).
      return false;
    }
    if (method === 'get_metadata') {
      const ids = toIdList(args[0]);
      return ids.map((id) => ({
        id: Number(id),
        create_uid: false,
        create_date: false,
        write_uid: false,
        write_date: false,
      }));
    }
    if (method === 'check_access_rights') {
      // Coarse access is enforced at write time; detailed ACLs/rules are not ported.
      return true;
    }
    if (method === 'name_get') {
      const ids = toIdList(args[0]);
      if (ids.length === 0) return [];
      const records = await descriptor.load(prisma, ids);
      return ids.flatMap((id) => {
        const rec = records.get(id);
        if (!rec) return [];
        const name = rec.display_name ?? rec.name ?? '';
        return [[Number(id), typeof name === 'string' ? name : String(name)]];
      });
    }
    if (method === 'default_get') {
      const names = Array.isArray(args[0])
        ? args[0].filter((v): v is string => typeof v === 'string')
        : [];
      const out: Record<string, unknown> = {};
      const writes = descriptor.writes;
      for (const name of names) {
        const field = descriptor.fields[name];
        if (!field) continue;
        const column = writes?.columns[name] ?? writes?.many2one[name];
        if (column !== undefined && writes && Object.hasOwn(writes.defaults, column)) {
          const value = writes.defaults[column];
          out[name] = typeof value === 'bigint' ? Number(value) : (value ?? false);
          continue;
        }
        if (field.type === 'boolean') out[name] = false;
        else if (field.type === 'integer' || field.type === 'float' || field.type === 'monetary')
          out[name] = 0;
        else if (field.type === 'one2many' || field.type === 'many2many') out[name] = [];
        else out[name] = false;
      }
      return out;
    }
    if (method === 'get_record_default_action') {
      const ids = toIdList(args[0]);
      return {
        type: 'ir.actions.act_window',
        res_model: model,
        views: [[false, 'form']],
        target: 'current',
        res_id: ids.length > 0 ? Number(ids[0]) : false,
        context: isRecord(kwargs.context) ? kwargs.context : {},
      };
    }
    switch (method) {
      case 'fields_get':
        return fieldsGet(
          descriptor.fields,
          args[0] ?? kwargs.allfields,
          args[1] ?? kwargs.attributes,
        );
      case 'read':
        return await readRecords(prisma, descriptor, args[0], args[1] ?? kwargs.fields);
      case 'search':
        return await searchRecords(prisma, descriptor, args, kwargs);
      case 'search_read':
        return await searchRead(prisma, descriptor, args, kwargs);
      case 'search_count':
        return await searchCount(prisma, descriptor, args, kwargs);
      case 'name_search':
        return await nameSearch(prisma, descriptor, args, kwargs);
      case 'get_views':
        return await getViews(prisma, descriptor, args, kwargs);
      default:
        throw new BadRequestException(
          `${model}.${method} is not served by the rewrite model API; read methods: ${READ_METHODS.join(', ')}`,
        );
    }
  } catch (error) {
    // An unsupported domain or field is the client's mistake, not a server error.
    if (error instanceof UnsupportedDomainError) throw new BadRequestException(error.message);
    throw error;
  }
}
