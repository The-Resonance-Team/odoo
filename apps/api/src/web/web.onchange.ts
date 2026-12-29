import type { PrismaService } from '@odoo/pkg-db';

import { partnerOnchange } from './web.onchange.partner';
import { isRecord } from './web.read.group';
import { sanitizeOnchangeValues } from './web.writes.values';

import type { ModelDescriptor } from './web.models';

interface ParsedOnchangeArgs {
  readonly ids: readonly number[];
  readonly values: unknown;
  readonly fieldNames: readonly string[];
  readonly fieldsSpec: Record<string, unknown> | undefined;
}

function fieldNamesOf(value: unknown): readonly string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

function idsOf(value: unknown): readonly number[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (id): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0,
  );
}

/**
 * Parses Odoo's webclient onchange call: [ids, values, field_names, fields_spec]
 * with kwargs.context; older callers send [values, field_names, fields_spec].
 */
function parseOnchangeArgs(
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): ParsedOnchangeArgs {
  const standard = Array.isArray(args[0]);
  const ids = idsOf(standard ? args[0] : (kwargs.ids ?? []));
  const values = (standard ? args[1] : args[0]) ?? kwargs.values;
  const fieldNames = fieldNamesOf((standard ? args[2] : args[1]) ?? kwargs.field_names ?? []);
  const spec = (standard ? args[3] : args[2]) ?? kwargs.fields_spec ?? kwargs.field_onchange;
  return {
    ids,
    values,
    fieldNames,
    fieldsSpec: isRecord(spec) ? spec : undefined,
  };
}

/**
 * Odoo 20 addons/web/models/models.py:2236 onchange: res.partner recomputes its
 * five @api.onchange handlers and computed commercial fields; other allow-listed
 * models keep the rewrite's sanitized safe echo. No domain changes are returned
 * (Odoo 20 evaluates domains client-side; only value and warning are returned).
 */
export async function dispatchOnchange(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const parsed = parseOnchangeArgs(args, kwargs);
  // Odoo web/models.py:2262: an unknown field name returns an empty result.
  if (parsed.fieldNames.some((name) => !(name in descriptor.fields))) return {};
  const values = sanitizeOnchangeValues(descriptor, parsed.values);
  if (descriptor.model !== 'res.partner') return { value: values, warning: false };
  return await partnerOnchange(prisma, descriptor, {
    values,
    fieldNames: parsed.fieldNames,
    fieldsSpec: parsed.fieldsSpec,
    ids: parsed.ids,
    firstCall: parsed.fieldNames.length === 0,
  });
}
