// Public entry point: pure ports of Odoo 20 hr_presence model behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// ORM wiring, searches and writes, the websocket IP log, views, data, mail
// templates and SMS are not ported; docs/diff/hr-presence.md maps every
// method.

export type { PresenceCheckResult, PresenceCheckValues } from './lib/presence-check';
export { computePresenceCheck } from './lib/presence-check';

export type { PresenceStateValues } from './lib/presence-state';
export {
  computePresenceState,
  computePublicPresenceState,
  HR_PRESENCE_STATE_LABELS,
  presenceStateLabel,
} from './lib/presence-state';
export type { HrPresenceState } from './lib/presence-state';

export type { ManualPresenceValues } from './lib/manual-presence';
export { checkManualPresenceAccess, manualPresenceValues } from './lib/manual-presence';

export type { PresenceControlConfig } from './lib/config-settings';
export { shouldCheckPresence } from './lib/config-settings';
