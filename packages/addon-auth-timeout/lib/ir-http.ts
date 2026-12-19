// Pure ports of the auth_timeout ir.http extensions.
// Source: odoo-old/addons/auth_timeout/models/ir_http.py (pinned
// 67611077d3ee):
//   _must_check_identity              :11-62
//   _check_identity                   :64-69
//   _set_session_inactivity           :71-107
//   _session_info_common_auth_timeout :109-125

import type { LockTimeouts } from './res-groups';

/** The session keys read by the auth_timeout decisions. */
export interface AuthSession {
  /** `session.create_time`, epoch seconds; Odoo falls back to 0 when absent. */
  create_time?: number;
  /** `session['identity-check-next']`, epoch seconds. */
  'identity-check-next'?: number | null;
  /** `session['identity-check-1fa']`: when and how the first factor was checked. */
  'identity-check-1fa'?: readonly [timestamp: number, authMethod: string] | null;
}

/**
 * `AuthRequirements` (odoo/addons/base/models/ir_http.py:68-92): the keys the
 * session checks may return. `fingerprint_check` is only produced by the base
 * implementation, which is passed through unchanged.
 */
export interface AuthRequirements {
  logout?: boolean;
  check_identity?: boolean;
  mfa?: boolean;
  first_fa_method?: string;
  fingerprint_check?: boolean;
  log_reason?: string;
}

/** `CheckIdentityResult` (base/models/ir_http.py:94-103), the credential-check answer. */
export interface CheckIdentityResult {
  mfa?: boolean;
  auth_methods?: string[];
  fingerprint_check?: boolean;
}

export interface MustCheckIdentityInput {
  /** The result of the user's `_get_lock_timeouts` in seconds. */
  timeouts: LockTimeouts;
  session: AuthSession;
  /** Current time in epoch seconds (`time.time()`). */
  now: number;
  /** The requirements returned by the super implementation; non-empty ones win. */
  superRequirements?: AuthRequirements;
}

function hasAuthRequirements(requirements: AuthRequirements | undefined): boolean {
  return requirements !== undefined && Object.keys(requirements).length > 0;
}

/**
 * `session.get(key, default)` semantics: a present key wins even when its
 * value is null.
 */
function sessionValue(
  session: AuthSession,
  key: 'create_time' | 'identity-check-next',
  fallback: number | null,
): number | null {
  const value = session[key];
  return value === undefined ? fallback : value;
}

/**
 * `_must_check_identity` (ir_http.py:11-62): decide whether the session must
 * re-authenticate.
 *
 * The base requirements win when present. Then, for the maximum session
 * duration (`lock_timeout`, compared with `create_time`) and the inactivity
 * timeout (`lock_timeout_inactivity`, compared with `identity-check-next`),
 * the configured timeouts are walked longest first; the first exceeded one
 * decides the result and its reason. Because only the inner loop breaks, an
 * exceeded inactivity timeout overwrites an exceeded session timeout, exactly
 * as in Odoo.
 *
 * `identity-check-next` marks when the shortest inactivity timeout is reached,
 * so a longer timeout is compared after subtracting the shortest one
 * (`firstTimeout`): its effective window is the shortest plus its own.
 */
export function mustCheckIdentity(input: MustCheckIdentityInput): AuthRequirements {
  const { timeouts, session, now } = input;
  if (hasAuthRequirements(input.superRequirements)) {
    return input.superRequirements as AuthRequirements;
  }

  let requirements: AuthRequirements = {};
  const inactivityTimeouts = timeouts.lock_timeout_inactivity;
  const firstInactivityTimeout = inactivityTimeouts.length ? inactivityTimeouts[0][0] : 0;
  const specs = [
    {
      timeoutType: 'lock_timeout',
      reauthType: 'logout',
      sessionKey: 'create_time',
      sessionKeyDefault: 0,
      firstTimeout: 0,
    },
    {
      timeoutType: 'lock_timeout_inactivity',
      reauthType: 'check_identity',
      sessionKey: 'identity-check-next',
      sessionKeyDefault: null,
      firstTimeout: firstInactivityTimeout,
    },
  ] as const;

  for (const spec of specs) {
    for (const [timeout, mfa] of [...timeouts[spec.timeoutType]].reverse()) {
      const threshold = now - timeout;
      const timestamp = sessionValue(session, spec.sessionKey, spec.sessionKeyDefault);
      if (timestamp === null || timestamp - spec.firstTimeout > threshold) {
        continue;
      }
      requirements =
        spec.reauthType === 'logout' ? { logout: true, mfa } : { check_identity: true, mfa };
      if (mfa) {
        const firstFa = session['identity-check-1fa'];
        if (firstFa) {
          const [timestamp1fa, authMethod1fa] = firstFa;
          if (timestamp1fa > threshold) {
            requirements.first_fa_method = authMethod1fa;
          }
        }
      }
      if (spec.reauthType === 'logout') {
        requirements.log_reason = `Logged out after ${timeout} seconds of inactivity.`;
      } else {
        const faType = mfa && session['identity-check-1fa'] ? '2FA' : '1FA';
        requirements.log_reason = `Locked after ${timeout} seconds of inactivity (${faType}).`;
      }
      break;
    }
  }
  return requirements;
}

/**
 * `_check_identity` (ir_http.py:64-69): a null result means the user validated
 * every requirement, so the pending inactivity marker is dropped.
 */
export function identityCheckClearsNextCheck(result: CheckIdentityResult | null): boolean {
  return result === null;
}

export interface SessionInactivityInput {
  session: AuthSession;
  /** Milliseconds of user inactivity, as sent by the web client. */
  inactivityPeriod: number;
  /** Shortest applicable inactivity timeout in seconds, or null. */
  timeout: number | null;
  /** Current time in epoch seconds (`time.time()`). */
  now: number;
  /** Odoo's force flag (websocket closed): treat the user as inactive regardless of duration. */
  force?: boolean;
}

/** The session mutations `_set_session_inactivity` decides, for the caller to apply and save. */
export interface SessionInactivityPlan {
  /** New value for `session['identity-check-next']`, when it must be written. */
  setNextCheck?: number;
  /** True when `session['identity-check-next']` must be removed. */
  clearNextCheck?: boolean;
  /** True when the caller must save the session (websocket requests do not save it). */
  save: boolean;
}

/**
 * `_set_session_inactivity` (ir_http.py:71-107): plan the session's
 * `identity-check-next` marker.
 *
 * Inactive (forced, or the inactivity period reached the shortest timeout):
 * `nextCheck = now + timeout - inactivity` is kept only when it is earlier than
 * the stored one. Active again: a stored marker in the future is removed. With
 * no timeout configured Odoo's `inactive` is falsy, so the active branch runs.
 */
export function planSessionInactivity(input: SessionInactivityInput): SessionInactivityPlan {
  // inactivity_period sent by the js is in milliseconds
  const inactivityPeriod = input.inactivityPeriod / 1000;
  const timeout = input.timeout;
  const inactive = timeout && (input.force || inactivityPeriod >= timeout);
  if (inactive && timeout) {
    const nextCheck = input.now + timeout - inactivityPeriod;
    const current = input.session['identity-check-next'];
    if (!current || nextCheck < current) {
      return { setNextCheck: nextCheck, save: true };
    }
  } else if (!inactive) {
    const timestamp = input.session['identity-check-next'];
    if (timestamp && timestamp > input.now) {
      return { clearNextCheck: true, save: true };
    }
  }
  return { save: false };
}

export interface BusInfo {
  last_id?: number;
  [key: string]: unknown;
}

export interface SessionInfo {
  bus_info?: BusInfo;
  lock_timeout_inactivity?: number;
  [key: string]: unknown;
}

export interface SessionInfoAuthTimeoutInput {
  sessionInfo: SessionInfo;
  /** `self.env.user._is_public()`. */
  isPublic: boolean;
  /** `self.env.user._get_lock_timeout_inactivity()`, in seconds. */
  inactivityTimeout: number | null;
}

export interface SessionInfoAuthTimeoutResult {
  sessionInfo: SessionInfo;
  /** True when the caller must set `bus_info` from `ir.http._get_bus_session_info()`. */
  needsBusSessionInfo: boolean;
}

/**
 * `_session_info_common_auth_timeout` (ir_http.py:109-125): for a non-public
 * user with an inactivity timeout, expose it to the web client and make sure
 * the bus info carries a `last_id`. Fetching the bus info is the caller's.
 */
export function addInactivityTimeoutToSessionInfo(
  input: SessionInfoAuthTimeoutInput,
): SessionInfoAuthTimeoutResult {
  const timeout = input.inactivityTimeout;
  if (!input.isPublic && timeout) {
    const sessionInfo: SessionInfo = { ...input.sessionInfo, lock_timeout_inactivity: timeout };
    return { sessionInfo, needsBusSessionInfo: !sessionInfo.bus_info?.last_id };
  }
  return { sessionInfo: input.sessionInfo, needsBusSessionInfo: false };
}
