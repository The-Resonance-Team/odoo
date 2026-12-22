// Statutory Regulatory Order uniqueness constraints.
// Source: odoo-old/addons/l10n_pk_edi/models/l10n_pk_edi_sro.py and
// odoo-old/addons/l10n_pk_edi/models/l10n_pk_edi_sro_item.py
// at Odoo 20 commit 67611077d3ee. The constraints raise a ValidationError;
// these return its message or null, and the caller raises.

import { pyTruthy } from './py';

export interface PkSroNameRecord {
  readonly name: string | false | null;
  readonly saleType: string;
}

/**
 * _constraint_sro_name (models/l10n_pk_edi_sro.py:15-31): the (name, sale type)
 * pairs occurring more than once, restricted to the names and sale types of the
 * records being validated, exactly like the read_group domain. `existing`
 * defaults to the validated records but should be every SRO row when the
 * database may hold duplicates outside them. The message lists the duplicate
 * names, 'Unnamed' for an empty one.
 */
export function duplicateSroNamesError(
  records: readonly PkSroNameRecord[],
  existing: readonly PkSroNameRecord[] = records,
): string | null {
  const names = new Set(records.map((record) => record.name));
  const saleTypes = new Set(records.map((record) => record.saleType));
  const counts = new Map<string, { name: string | false | null; count: number }>();
  for (const record of existing) {
    if (!names.has(record.name) || !saleTypes.has(record.saleType)) {
      continue;
    }
    const key = `${record.saleType}\u0000${record.name ?? ''}`;
    const entry = counts.get(key) ?? { name: record.name, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  const duplicates = [...counts.values()].filter((entry) => entry.count > 1);
  if (duplicates.length === 0) {
    return null;
  }
  const names_ = duplicates.map((entry) => entry.name || 'Unnamed').join(', ');
  return `A Statutory Regulatory Order with this name already exists for its Sale Type: ${names_}`;
}

export interface PkSroItemRecord {
  readonly id: number;
  readonly name: string | false | null;
}

/**
 * _constraint_sro_item_name, check half (models/l10n_pk_edi_sro_item.py:12-16):
 * an item's name may not repeat among the other items of its SRO. Empty names
 * compare equal too, like Python's `name in mapped('name')`; `siblings` is the
 * SRO's full item set, the item itself included and skipped by id.
 */
export function sroItemNameTaken(
  item: PkSroItemRecord & { readonly sroId: unknown },
  siblings: readonly PkSroItemRecord[],
): boolean {
  if (!pyTruthy(item.sroId)) {
    return false;
  }
  const name = item.name ?? false;
  return siblings.some((sibling) => sibling.id !== item.id && (sibling.name ?? false) === name);
}

/** _constraint_sro_item_name's message (models/l10n_pk_edi_sro_item.py:16). */
export const SRO_ITEM_NAME_ERROR =
  'Statutory Regulatory Order item names must be unique within the same Statutory Regulatory Order Schedule.';

/** The constraint as one decision: the message when the name is taken, else null. */
export function duplicateSroItemNameError(
  item: PkSroItemRecord & { readonly sroId: unknown },
  siblings: readonly PkSroItemRecord[],
): string | null {
  return sroItemNameTaken(item, siblings) ? SRO_ITEM_NAME_ERROR : null;
}
