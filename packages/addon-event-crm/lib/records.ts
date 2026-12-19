// Recordset helpers shared by the event_crm ports. Odoo recordsets are
// ordered and Python truthiness decides emptiness; both matter for the lead
// heuristics.
// Source: odoo-old/addons/event_crm/models/event_registration.py (pinned
// 67611077d3ee): _find_first_notnull (:386-390) and the sorted('id') calls.

export interface Identified {
  readonly id: bigint;
}

/** `recordset.sorted('id')`: ascending id, a stable sort like Odoo's. */
export function sortedById<T extends Identified>(records: readonly T[]): T[] {
  return [...records].sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
}

/**
 * Python truthiness for the values these ports carry: None/False, 0, 0n, ''
 * and empty collections are falsy, everything else truthy.
 */
export function isOdooTruthy(value: unknown): boolean {
  if (
    value === null ||
    value === undefined ||
    value === false ||
    value === 0 ||
    value === 0n ||
    value === ''
  ) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.length > 0;
  }
  if (value instanceof Map || value instanceof Set) {
    return value.size > 0;
  }
  return true;
}

/**
 * Python `str()` for the values the ports carry. `null` models Odoo's False
 * (an unset Char or many2one), which prints as 'False' inside an f-string.
 */
export function pythonStr(value: unknown): string {
  if (value === null || value === undefined || value === false) {
    return 'False';
  }
  return String(value);
}

/**
 * `_find_first_notnull` (event_registration.py:386-390): the first truthy
 * value of the sequence, null where Odoo returns False. Relational values are
 * already ids in the ports, so `_convert_value` adds nothing here.
 */
export function findFirstNotNull<T>(values: Iterable<T>): T | null {
  for (const value of values) {
    if (isOdooTruthy(value)) {
      return value;
    }
  }
  return null;
}
