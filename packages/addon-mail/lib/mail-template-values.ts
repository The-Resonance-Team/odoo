// Pure value assembly of Odoo 20 mail.template rendering.
// Source: odoo-old/addons/mail/models/mail_template.py (pinned 67611077d3ee):
//   _generate_template_recipients   :514-529
//   _generate_template_static_values :555-586
//   _parse_partner_list_ids        :678-699
// Recordsets, ORM lookups, partner searches and DML stay in the caller.

import { isPyTruthy } from './python-value';
import { parsePythonLiteral } from './python-literal';

/**
 * `_parse_partner_list_ids` (mail_template.py:678-699): a Python literal list
 * or tuple of ids, or a comma-separated string when it is not a literal; each
 * item is stripped, empty and non-numeric ones are dropped, strings and floats
 * convert like `int()`. A bare value becomes a one-item list. Non-scalar
 * containers would raise TypeError in Odoo and are dropped here, and only
 * ASCII digits with single underscores are accepted.
 */
export function parsePartnerListIds(partnerListIds?: string | null): bigint[] {
  const text = partnerListIds || '[]';
  let parsed: unknown;
  try {
    parsed = parsePythonLiteral(text);
  } catch {
    parsed = text.split(',');
  }
  const items = Array.isArray(parsed) ? parsed : [parsed];
  const ids: bigint[] = [];
  for (const item of items) {
    const id = toPartnerId(item);
    if (id !== null) {
      ids.push(id);
    }
  }
  return ids;
}

function toPartnerId(value: unknown): bigint | null {
  let item = value;
  if (typeof item === 'string') {
    item = item.trim();
  }
  if (!isPyTruthy(item)) {
    return null;
  }
  if (typeof item === 'boolean') {
    return 1n;
  }
  if (typeof item === 'number') {
    return Number.isFinite(item) ? BigInt(Math.trunc(item)) : null;
  }
  if (typeof item === 'string') {
    const match = /^([+-]?)(\d(?:_?\d)*)$/.exec(item);
    return match ? BigInt(match[1] + match[2].replaceAll('_', '')) : null;
  }
  return null;
}

/** Rendered Char values are text; Odoo's False behaves like the empty string. */
function templateText(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }
  if (value === null || value === undefined || value === false) {
    return '';
  }
  return String(value);
}

/** The partner ids a template's rendered `partner_to`/`partner_cc` values name. */
export function collectTemplatePartnerIds(
  renderResults: ReadonlyMap<bigint, Readonly<Record<string, unknown>>>,
): Set<bigint> {
  const ids = new Set<bigint>();
  for (const values of renderResults.values()) {
    for (const field of ['partner_to', 'partner_cc'] as const) {
      for (const id of parsePartnerListIds(templateText(values[field]))) {
        ids.add(id);
      }
    }
  }
  return ids;
}

export interface TemplateRecipientValues {
  /** `partner_ids` after the conversion (existing entries kept, then the parsed ids). */
  readonly partnerIds: readonly bigint[];
  /** `partner_cc_ids` after the conversion. */
  readonly partnerCcIds: readonly bigint[];
  /** The record values without `partner_to`/`partner_cc`, both id lists written back. */
  readonly values: Readonly<Record<string, unknown>>;
}

/**
 * The `partner_to`/`partner_cc` to `partner_ids`/`partner_cc_ids`
 * conversion (mail_template.py:514-529) of one rendered record: each text value
 * is parsed, intersected with the partners that exist, and appended to the
 * target id list (a missing target list starts empty). Odoo extends with a
 * Python set, whose order is arbitrary; the port sorts the added ids.
 */
export function convertTemplatePartnerFields(
  recordValues: Readonly<Record<string, unknown>>,
  existingPartnerIds: ReadonlySet<bigint>,
): TemplateRecipientValues {
  const values: Record<string, unknown> = { ...recordValues };
  const partnerIds = asBigintList(values.partner_ids);
  const partnerCcIds = asBigintList(values.partner_cc_ids);
  for (const [source, target] of [
    ['partner_to', 'partner_ids'],
    ['partner_cc', 'partner_cc_ids'],
  ] as const) {
    const partner = values[source] ?? '';
    delete values[source];
    if (!isPyTruthy(partner)) {
      continue;
    }
    const parsed = new Set(parsePartnerListIds(templateText(partner)));
    const added = [...parsed].filter((id) => existingPartnerIds.has(id)).sort(compareBigInt);
    (target === 'partner_ids' ? partnerIds : partnerCcIds).push(...added);
  }
  values.partner_ids = partnerIds;
  values.partner_cc_ids = partnerCcIds;
  return { partnerIds, partnerCcIds, values };
}

function asBigintList(value: unknown): bigint[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is bigint => typeof item === 'bigint');
}

function compareBigInt(left: bigint, right: bigint): number {
  if (left < right) {
    return -1;
  }
  return left > right ? 1 : 0;
}

export interface TemplateStaticValues {
  readonly autoDelete?: boolean | null;
  readonly emailLayoutXmlid?: string | null;
  readonly mailServerId?: bigint | null;
  readonly model?: string | null;
}

/**
 * `_generate_template_static_values` (mail_template.py:555-586): for every
 * record id the requested static fields are copied from the template:
 * auto_delete, email_layout_xmlid, mail_server_id.id, model, and res_id
 * (`res_id or False`, null for a falsy id). Existing render results are
 * copied, never mutated.
 */
export function generateTemplateStaticValues(
  template: TemplateStaticValues,
  resIds: readonly bigint[],
  renderFields: ReadonlySet<string>,
  renderResults: ReadonlyMap<bigint, Readonly<Record<string, unknown>>> = new Map(),
): Map<bigint, Record<string, unknown>> {
  const results = new Map<bigint, Record<string, unknown>>();
  for (const [resId, values] of renderResults) {
    results.set(resId, { ...values });
  }
  for (const resId of resIds) {
    const values = results.get(resId) ?? {};
    if (renderFields.has('auto_delete')) {
      values.auto_delete = template.autoDelete ?? false;
    }
    if (renderFields.has('email_layout_xmlid')) {
      values.email_layout_xmlid = template.emailLayoutXmlid ?? null;
    }
    if (renderFields.has('mail_server_id')) {
      values.mail_server_id = template.mailServerId ?? null;
    }
    if (renderFields.has('model')) {
      values.model = template.model ?? null;
    }
    if (renderFields.has('res_id')) {
      values.res_id = resId || null;
    }
    results.set(resId, values);
  }
  return results;
}
