import type { PrismaService } from '@odoo/pkg-db';

import { toIdList } from './web.mappers';
import { isRecord } from './web.read.group';

import type { ModelDescriptor } from './web.models';
import type { WriteClient } from './web.writes';

export async function userContextGet(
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

/** Odoo's default_get: static and DB-derived defaults from the write surface, else type defaults. */
export async function defaultGet(
  prisma: PrismaService,
  args: readonly unknown[],
  descriptor: ModelDescriptor,
  sessionUserId?: bigint,
): Promise<Record<string, unknown>> {
  const names = Array.isArray(args[0])
    ? args[0].filter((v): v is string => typeof v === 'string')
    : [];
  const out: Record<string, unknown> = {};
  const writes = descriptor.writes;
  const dynamicDefaults = writes?.defaultValues
    ? await writes.defaultValues(
        prisma.client as unknown as WriteClient,
        {},
        'default_get',
        sessionUserId,
      )
    : {};
  for (const name of names) {
    const field = descriptor.fields[name];
    if (!field) continue;
    const column =
      writes?.translatedColumns?.[name] ?? writes?.columns[name] ?? writes?.many2one[name];
    if (column !== undefined && writes && Object.hasOwn(writes.defaults, column)) {
      const value = writes.defaults[column];
      out[name] = typeof value === 'bigint' ? Number(value) : (value ?? false);
      continue;
    }
    if (column !== undefined && Object.hasOwn(dynamicDefaults, column)) {
      const value = dynamicDefaults[column];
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

/** Odoo's name_get: [id, display_name] pairs in the requested order. */
export async function nameGet(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
): Promise<(number | string)[][]> {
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

/** Odoo's get_metadata: the rewrite has no create/write audit columns yet. */
export function getMetadata(args: readonly unknown[]): Record<string, unknown>[] {
  return toIdList(args[0]).map((id) => ({
    id: Number(id),
    create_uid: false,
    create_date: false,
    write_uid: false,
    write_date: false,
  }));
}

/** Coarse access is enforced at write time; detailed ACLs/rules are not ported. */
export function checkAccessRights(): true {
  return true;
}

/** ir.ui_view.py returns False for get_formview_id in the rewrite scope. */
export function getFormviewId(): false {
  return false;
}

/** Minimal get_record_default_action for the requested model. */
export function getRecordDefaultAction(
  model: string,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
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
