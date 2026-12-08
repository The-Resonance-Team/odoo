import { isCapability, type Capability } from './capabilities';

import type { AccessDecision, AccessDenialReason, Principal } from './types';

/** Every decision is company-scoped; `null`/`undefined` means no company. */
type TargetCompany = bigint | null | undefined;

type PrincipalReason = Extract<AccessDenialReason, 'malformed_principal' | 'unknown_capability'>;

interface CheckedPrincipal {
  readonly capabilities: ReadonlySet<Capability>;
  readonly companyIds: ReadonlySet<bigint>;
}

type PrincipalCheck =
  | { readonly ok: true; readonly principal: CheckedPrincipal }
  | { readonly ok: false; readonly reason: PrincipalReason };

function isPositiveId(value: unknown): value is bigint {
  return typeof value === 'bigint' && value > 0n;
}

/**
 * Validate the principal at runtime. The TypeScript shape is not a guarantee:
 * the caller can hand over session or import data, so anything unexpected
 * denies instead of being coerced.
 */
function checkPrincipal(principal: Principal): PrincipalCheck {
  if (principal === null || typeof principal !== 'object') {
    return { ok: false, reason: 'malformed_principal' };
  }
  const { userId, companyIds, capabilities } = principal;
  if (!isPositiveId(userId)) {
    return { ok: false, reason: 'malformed_principal' };
  }
  if (!Array.isArray(companyIds) || !companyIds.every(isPositiveId)) {
    return { ok: false, reason: 'malformed_principal' };
  }
  if (!Array.isArray(capabilities)) {
    return { ok: false, reason: 'malformed_principal' };
  }
  for (const capability of capabilities) {
    if (!isCapability(capability)) {
      return { ok: false, reason: 'unknown_capability' };
    }
  }
  return {
    ok: true,
    principal: { capabilities: new Set(capabilities), companyIds: new Set(companyIds) },
  };
}

function decide(
  principal: Principal,
  capability: Capability,
  companyId: TargetCompany,
): AccessDecision {
  const checked = checkPrincipal(principal);
  if (!checked.ok) {
    return { allowed: false, capability, reason: checked.reason };
  }
  if (!isPositiveId(companyId)) {
    return { allowed: false, capability, reason: 'missing_company' };
  }
  if (!checked.principal.companyIds.has(companyId)) {
    return { allowed: false, capability, reason: 'company_not_allowed' };
  }
  if (!checked.principal.capabilities.has(capability)) {
    return { allowed: false, capability, reason: 'missing_capability' };
  }
  return { allowed: true, capability };
}

/** Create or edit an invoice, refund or payment (Odoo `group_account_invoice`). */
export function canCreateInvoice(principal: Principal, companyId: TargetCompany): AccessDecision {
  return decide(principal, 'accounting.createInvoice', companyId);
}

/** Read ledger entries and accounting reports (Odoo `group_account_readonly`). */
export function canReadLedger(principal: Principal, companyId: TargetCompany): AccessDecision {
  return decide(principal, 'accounting.readLedger', companyId);
}

/** Post a journal entry (Odoo `group_account_user`). */
export function canPostEntry(principal: Principal, companyId: TargetCompany): AccessDecision {
  return decide(principal, 'accounting.postEntry', companyId);
}

/** Register a payment against an invoice or bill (Odoo `group_account_invoice`). */
export function canRegisterPayment(principal: Principal, companyId: TargetCompany): AccessDecision {
  return decide(principal, 'accounting.registerPayment', companyId);
}

/** Reverse a posted entry (Odoo `group_account_manager`). */
export function canReverseEntry(principal: Principal, companyId: TargetCompany): AccessDecision {
  return decide(principal, 'accounting.reverseEntry', companyId);
}

/** Reset a posted entry to draft (Odoo `group_account_manager`). */
export function canResetToDraft(principal: Principal, companyId: TargetCompany): AccessDecision {
  return decide(principal, 'accounting.resetToDraft', companyId);
}

/** Lock accounting dates and periods (Odoo `group_account_manager`). */
export function canLockDates(principal: Principal, companyId: TargetCompany): AccessDecision {
  return decide(principal, 'accounting.lockDates', companyId);
}

/** Change accounting settings and configuration (Odoo `group_account_manager`). */
export function canManageSettings(principal: Principal, companyId: TargetCompany): AccessDecision {
  return decide(principal, 'accounting.manageSettings', companyId);
}
