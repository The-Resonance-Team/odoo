// Pure ports of the auth_timeout res.users extensions.
// Source: odoo-old/addons/auth_timeout/models/res_users.py (pinned
// 67611077d3ee).

import type { LockTimeouts } from './res-groups';

/**
 * `_get_lock_timeout_inactivity` (res_users.py:21-34): the shortest applicable
 * inactivity timeout in seconds, or null when none is configured.
 *
 * `_get_lock_timeouts` (:7-19) only browses the user's groups, so the caller
 * passes its result; the group-side computation is `computeLockTimeouts`.
 */
export function getLockTimeoutInactivity(timeouts: LockTimeouts): number | null {
  const inactivity = timeouts.lock_timeout_inactivity;
  return inactivity.length ? inactivity[0][0] : null;
}
