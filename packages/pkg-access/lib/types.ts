import type { Capability } from './capabilities';

/**
 * The caller of an authorized operation (ADR 0016). Authentication, sessions
 * and credentials are out of scope: the principal is supplied by the caller.
 */
export interface Principal {
  readonly userId: bigint;
  readonly companyIds: readonly bigint[];
  readonly capabilities: readonly Capability[];
}

/**
 * Stable reason codes for a denied decision. They are part of the policy's
 * public contract (logs, tests and callers may match on them), so rename one
 * only with a deliberate migration.
 */
export type AccessDenialReason =
  | 'malformed_principal'
  | 'unknown_capability'
  | 'missing_company'
  | 'company_not_allowed'
  | 'missing_capability';

/** An explicit decision: allowed, or denied with a stable reason code. */
export type AccessDecision =
  | { readonly allowed: true; readonly capability: Capability }
  | {
      readonly allowed: false;
      readonly capability: Capability;
      readonly reason: AccessDenialReason;
    };
