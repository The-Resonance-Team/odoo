// Public entry point: pure ports of Odoo 20 hr_presence model behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// The presence check and state compute are canonical in addon-hr-attendance
// (lib/presence.ts) and re-exported here; this package keeps only the ports
// that hr_presence alone defines (#369).
// ORM wiring, searches and writes, the websocket IP log, views, data, mail
// templates and SMS are not ported; docs/diff/hr-presence.md maps every
// method.

export type {
  HrPresenceState,
  PresenceCheckResult,
  PresenceCheckValues,
  PresenceStateValues,
} from '@odoo/addon-hr-attendance';
export { computePresenceCheck, computePresenceState } from '@odoo/addon-hr-attendance';

export {
  computePublicPresenceState,
  HR_PRESENCE_STATE_LABELS,
  presenceStateLabel,
} from './lib/presence-state';

export type { ManualPresenceValues } from './lib/manual-presence';
export { checkManualPresenceAccess, manualPresenceValues } from './lib/manual-presence';

export type { PresenceControlConfig } from './lib/config-settings';
export { shouldCheckPresence } from './lib/config-settings';
