// Pure ports of the phone.blacklist decisions and the portal-user number
// collection.
// Sources: odoo-old/addons/phone_validation/models
//   phone_blacklist.py
//     create         :24-59
//     write          :61-68
//     _search_number :70-76
//     _add           :82-102
//     _remove        :108-127
//   res_users.py
//     _deactivate_portal_user :10-31
// ORM searches, DML, mail logging and message posting stay in the caller;
// every function here returns a plan.

export interface BlacklistValue {
  readonly number: string;
  readonly active?: boolean;
}

export interface BlacklistEntry {
  readonly id: number;
  readonly number: string;
  readonly active: boolean;
}

/** `env.user._phone_format(number=..., raise_exception=True)`; throws on failure. */
export type SanitizeNumber = (number: string) => string;
/** `env.user._phone_format(number=...)`; null on failure. */
export type SanitizeSearchNumber = (number: string) => string | null;

export interface BlacklistCreatePlan {
  /** Existing inactive entries to reactivate, by id. */
  readonly activateIds: readonly number[];
  /** New entries to create, deduplicated, in request order. */
  readonly toCreate: readonly BlacklistValue[];
  /** Requested numbers in request order; the caller maps them to ids. */
  readonly orderedNumbers: readonly string[];
}

/**
 * `create` (phone_blacklist.py:24-59): sanitize and deduplicate the values,
 * reactivate matching inactive entries unless the request keeps them inactive,
 * and create only numbers that do not exist yet. `existing` must hold every
 * entry, active or not, whose number is requested.
 */
export function planBlacklistCreate(
  values: readonly BlacklistValue[],
  existing: readonly BlacklistEntry[],
  sanitize: SanitizeNumber,
): BlacklistCreatePlan {
  const toCreate: BlacklistValue[] = [];
  const done = new Set<string>();
  for (const value of values) {
    const sanitized = sanitize(value.number);
    if (done.has(sanitized)) {
      continue;
    }
    done.add(sanitized);
    toCreate.push({ ...value, number: sanitized });
  }

  const numbersRequested = toCreate.map((value) => value.number);
  const requested = new Set(numbersRequested);
  const existingEntries = existing.filter((entry) => requested.has(entry.number));
  const keepInactive = new Set(
    toCreate.filter((value) => value.active === false).map((value) => value.number),
  );
  const activateIds = existingEntries
    .filter((entry) => !entry.active && !keepInactive.has(entry.number))
    .map((entry) => entry.id);
  const existingNumbers = new Set(existingEntries.map((entry) => entry.number));
  const toCreateFiltered = toCreate.filter((value) => !existingNumbers.has(value.number));

  return { activateIds, toCreate: toCreateFiltered, orderedNumbers: numbersRequested };
}

/**
 * `write` (phone_blacklist.py:61-68): a written number is sanitized; other
 * values are kept unchanged.
 */
export function sanitizeBlacklistWrite(
  values: Readonly<Record<string, string>>,
  sanitize: SanitizeNumber,
): Record<string, string> {
  if (!('number' in values)) {
    return { ...values };
  }
  return { ...values, number: sanitize(values.number) };
}

export interface BlacklistSearch {
  readonly operator: string;
  readonly value: string | readonly string[];
}

/**
 * `_search_number` (phone_blacklist.py:70-76): `in` / `not in` sanitize
 * every value, other operators a single value; an unsanitizable number is
 * searched unchanged.
 */
export function sanitizeBlacklistSearch(
  search: BlacklistSearch,
  sanitize: SanitizeSearchNumber,
): BlacklistSearch {
  if (search.operator === 'in' || search.operator === 'not in') {
    const values = Array.isArray(search.value) ? search.value : [search.value as string];
    return {
      operator: search.operator,
      value: values.map((number) => sanitize(number) || number),
    };
  }
  const number = search.value as string;
  return { operator: search.operator, value: sanitize(number) || number };
}

export interface BlacklistAddPlan {
  /** Existing entries matching a requested number, by id. */
  readonly existingIds: readonly number[];
  /** All requested numbers; create reactivates or creates them. */
  readonly toCreate: readonly string[];
  /** Requested numbers with no existing entry, in request order. */
  readonly newNumbers: readonly string[];
}

/**
 * `_add` (phone_blacklist.py:82-102): the records returned by create are the
 * existing entries plus the newly created ones; the message logging and mail
 * posting around them are the caller's.
 */
export function planBlacklistAdd(
  numbers: readonly string[],
  existing: readonly BlacklistEntry[],
): BlacklistAddPlan {
  const requested = new Set(numbers);
  const existingEntries = existing.filter((entry) => requested.has(entry.number));
  const existingNumbers = new Set(existingEntries.map((entry) => entry.number));
  return {
    existingIds: existingEntries.map((entry) => entry.id),
    toCreate: numbers,
    newNumbers: numbers.filter((number) => !existingNumbers.has(number)),
  };
}

export interface BlacklistRemovePlan {
  /** Existing entries to archive, by id. */
  readonly archiveIds: readonly number[];
  /** Numbers with no entry, created inactive, in request order. */
  readonly toCreateInactive: readonly string[];
}

/**
 * `_remove` (phone_blacklist.py:108-127): archive matching entries and create
 * inactive entries for the missing numbers.
 */
export function planBlacklistRemove(
  numbers: readonly string[],
  existing: readonly BlacklistEntry[],
): BlacklistRemovePlan {
  const requested = new Set(numbers);
  const records = existing.filter((entry) => requested.has(entry.number));
  const found = new Set(records.map((entry) => entry.number));
  return {
    archiveIds: records.map((entry) => entry.id),
    toCreateInactive: numbers.filter((number) => !found.has(number)),
  };
}

export interface PortalUserNumbers {
  readonly id: number;
  /** `user._phone_format(fname=...)` by number field, null on failure. */
  readonly formattedNumbers: Readonly<Record<string, string | null>>;
}

/**
 * `_deactivate_portal_user` (res_users.py:10-31): collect the user's
 * formattable numbers before deactivation; a later user wins for the same
 * number, as Odoo's dict assignment does.
 */
export function collectPortalNumbersToBlacklist(
  users: readonly PortalUserNumbers[],
  numberFields: readonly string[],
): Map<string, number> {
  const numbers = new Map<string, number>();
  for (const user of users) {
    for (const fname of numberFields) {
      const number = user.formattedNumbers[fname];
      if (number) {
        numbers.set(number, user.id);
      }
    }
  }
  return numbers;
}
