/**
 * Accounting capability policy: pure, fail-closed authorization decisions for
 * accounting actions, with no I/O and no database dependency (ADR 0016).
 * The only public entry point of this package (see packages/README.md).
 *
 * A Principal is supplied by the caller; this package does not authenticate
 * anyone, load Odoo groups, or apply `ir.rule` domains. Every `can*` decision
 * denies when the principal is malformed, names an unknown capability, has no
 * target company, lacks the record's company in its company scope, or lacks
 * the requested capability.
 */

export { CAPABILITIES } from './lib/capabilities';
export type { Capability } from './lib/capabilities';
export {
  canCreateInvoice,
  canLockDates,
  canManageSettings,
  canPostEntry,
  canReadLedger,
  canRegisterPayment,
  canResetToDraft,
  canReverseEntry,
} from './lib/decide';
export { ODOO_ACCOUNTING_GROUP_CAPABILITIES } from './lib/odoo-groups';
export type { OdooAccountingGroup } from './lib/odoo-groups';
export type { AccessDecision, AccessDenialReason, Principal } from './lib/types';
