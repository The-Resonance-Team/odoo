// Pure ports of the auth_timeout res.groups extensions.
// Source: odoo-old/addons/auth_timeout/models/res_groups.py (pinned
// 67611077d3ee): the timeout fields, their UI computes/inverses/onchanges and
// the per-user timeout computation.

/**
 * `CACHE_INVALIDATE_FIELDS` (res_groups.py:3): the timeout fields whose
 * create/write/unlink invalidates the `_get_lock_timeouts` ormcache.
 */
export const CACHE_INVALIDATE_FIELDS = [
  'lock_timeout',
  'lock_timeout_mfa',
  'lock_timeout_inactivity',
  'lock_timeout_inactivity_mfa',
] as const;

/** The two timeout dictionaries returned by `_get_lock_timeouts`. */
export type LockTimeoutType = 'lock_timeout' | 'lock_timeout_inactivity';

/** One `(timeout in seconds, requires mfa)` entry, shortest first. */
export type LockTimeoutEntry = readonly [timeout: number, mfa: boolean];

/** The exact dictionary returned by `_get_lock_timeouts` (res_groups.py:191-235). */
export type LockTimeouts = Record<LockTimeoutType, LockTimeoutEntry[]>;

/** `lock_timeout_2fa_selection` / `lock_timeout_inactivity_2fa_selection` values. */
export type LockTimeout2faSelection = 'without_2fa' | 'with_2fa';

/**
 * One `res.groups` record projected to the timeout fields, in minutes for the
 * integer fields. The caller passes every group of `all_implied_ids` (which
 * includes the group itself, base/models/res_groups.py:362-367).
 */
export interface GroupLockTimeoutValues {
  /** `lock_timeout`, in minutes. */
  lockTimeout: number;
  /** `lock_timeout_mfa`. */
  lockTimeoutMfa: boolean;
  /** `lock_timeout_inactivity`, in minutes. */
  lockTimeoutInactivity: number;
  /** `lock_timeout_inactivity_mfa`. */
  lockTimeoutInactivityMfa: boolean;
}

/**
 * `_compute_has_lock_timeout` (res_groups.py:90-93) and
 * `_compute_lock_timeout_inactivity_bool` (:112-115): the flag is the
 * truthiness of the matching integer timeout.
 */
export function computeHasTimeout(timeout: number): boolean {
  return Boolean(timeout);
}

/**
 * `_compute_lock_timeout_2fa_selection` (res_groups.py:103-106) and
 * `_compute_lock_timeout_inactivity_2fa_selection` (:125-130): the selection
 * mirrors the MFA boolean.
 */
export function compute2faSelection(mfa: boolean): LockTimeout2faSelection {
  return mfa ? 'with_2fa' : 'without_2fa';
}

/**
 * `_inverse_lock_timeout_2fa_selection` (res_groups.py:108-110) and
 * `_inverse_lock_timeout_inactivity_2fa_selection` (:132-134): only
 * `with_2fa` enables MFA.
 */
export function inverse2faSelection(selection: LockTimeout2faSelection): boolean {
  return selection === 'with_2fa';
}

/**
 * `_onchange_has_lock_timeout` (res_groups.py:136-144): enabling the timeout
 * defaults to one day (1440 minutes) with MFA, disabling it clears both the
 * timeout and MFA. Odoo assigns `False` to the integer field, i.e. 0.
 */
export function onchangeHasLockTimeout(hasLockTimeout: boolean): {
  lockTimeout: number;
  lockTimeoutMfa: boolean;
} {
  if (!hasLockTimeout) {
    return { lockTimeout: 0, lockTimeoutMfa: false };
  }
  return { lockTimeout: 1440, lockTimeoutMfa: true };
}

/**
 * `_onchange_has_lock_timeout_inactivity` (res_groups.py:154-162): enabling
 * the inactivity timeout defaults to 15 minutes without MFA, disabling it
 * clears both the timeout and MFA.
 */
export function onchangeHasLockTimeoutInactivity(hasLockTimeoutInactivity: boolean): {
  lockTimeoutInactivity: number;
  lockTimeoutInactivityMfa: boolean;
} {
  if (!hasLockTimeoutInactivity) {
    return { lockTimeoutInactivity: 0, lockTimeoutInactivityMfa: false };
  }
  return { lockTimeoutInactivity: 15, lockTimeoutInactivityMfa: false };
}

/**
 * `_get_lock_timeouts` (res_groups.py:191-235): for each timeout type keep the
 * shortest configured timeout requiring MFA and the shortest one without it
 * (seconds), dropping the non-MFA one when it is not strictly shorter than the
 * MFA one. Entries are sorted shortest first. Groups with a falsy timeout are
 * ignored; the `@api.ormcache` decorator and the context reset are out of scope.
 */
export function computeLockTimeouts(groups: readonly GroupLockTimeoutValues[]): LockTimeouts {
  const result = {} as LockTimeouts;
  const specs = [
    ['lock_timeout', 'lockTimeout', 'lockTimeoutMfa'],
    ['lock_timeout_inactivity', 'lockTimeoutInactivity', 'lockTimeoutInactivityMfa'],
  ] as const;

  for (const [key, timeoutField, mfaField] of specs) {
    const values = groups
      .filter((group) => Boolean(group[timeoutField]))
      .map((group): [number, boolean] => [group[timeoutField], group[mfaField]]);
    const nonMfa = values.filter(([, mfa]) => !mfa).map(([timeout]) => timeout);
    const mfa = values.filter(([, requiresMfa]) => requiresMfa).map(([timeout]) => timeout);
    const minNonMfa = nonMfa.length ? Math.min(...nonMfa) : null;
    const minMfa = mfa.length ? Math.min(...mfa) : null;

    const entries: LockTimeoutEntry[] = [];
    if (minMfa) {
      entries.push([minMfa * 60, true]);
    }
    if (minNonMfa && (!minMfa || minNonMfa < minMfa)) {
      entries.push([minNonMfa * 60, false]);
    }
    entries.sort(
      ([leftTimeout, leftMfa], [rightTimeout, rightMfa]) =>
        leftTimeout - rightTimeout || Number(leftMfa) - Number(rightMfa),
    );
    result[key] = entries;
  }

  return result;
}

/**
 * `create` (res_groups.py:172-177) and `write` (:179-183) cache decision: a
 * timeout field present in any values dictionary invalidates the cache, even
 * when its value is falsy (Odoo tests membership, not truthiness).
 */
export function touchesLockTimeoutCache(valsList: readonly Record<string, unknown>[]): boolean {
  return valsList.some((vals) => CACHE_INVALIDATE_FIELDS.some((field) => field in vals));
}

/**
 * `unlink` (res_groups.py:185-189) cache decision: a deleted group invalidates
 * the cache when any of its timeout values is truthy.
 */
export function hasLockTimeoutValues(group: GroupLockTimeoutValues): boolean {
  return Boolean(
    group.lockTimeout ||
    group.lockTimeoutMfa ||
    group.lockTimeoutInactivity ||
    group.lockTimeoutInactivityMfa,
  );
}
