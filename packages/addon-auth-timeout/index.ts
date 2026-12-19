// Public entry point: pure ports of Odoo 20 auth_timeout behavior (res.groups
// timeout UI helpers and timeout computation, res.users shortest inactivity
// timeout, auth_totp.device trusted age, and the ir.http session expiry,
// identity-check, inactivity and session-info decisions). Implementation lives
// in lib/ and is private (packages/README.md). The views, the browser service,
// the websocket transport, the session store and the ORM writes are not
// ported; docs/diff/auth-timeout.md maps every method to ported, gap or out of
// scope.

export type { DelayUnit } from './lib/delay';
export { DELAY_UNITS, humanReadableDelay, humanReadableDelayToMinutes } from './lib/delay';

export type {
  GroupLockTimeoutValues,
  LockTimeout2faSelection,
  LockTimeoutEntry,
  LockTimeoutType,
  LockTimeouts,
} from './lib/res-groups';
export {
  CACHE_INVALIDATE_FIELDS,
  compute2faSelection,
  computeHasTimeout,
  computeLockTimeouts,
  hasLockTimeoutValues,
  inverse2faSelection,
  onchangeHasLockTimeout,
  onchangeHasLockTimeoutInactivity,
  touchesLockTimeoutCache,
} from './lib/res-groups';

export { getLockTimeoutInactivity } from './lib/res-users';

export { trustedDeviceAge } from './lib/auth-totp-device';

export type {
  AuthRequirements,
  AuthSession,
  BusInfo,
  CheckIdentityResult,
  MustCheckIdentityInput,
  SessionInactivityInput,
  SessionInactivityPlan,
  SessionInfo,
  SessionInfoAuthTimeoutInput,
  SessionInfoAuthTimeoutResult,
} from './lib/ir-http';
export {
  addInactivityTimeoutToSessionInfo,
  identityCheckClearsNextCheck,
  mustCheckIdentity,
  planSessionInactivity,
} from './lib/ir-http';
