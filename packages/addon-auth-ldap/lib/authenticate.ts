// _authenticate (res_company_ldap.py:141-177): the empty-password guard
// (RFC 4513 section 6.3.1), the single-entry requirement, the bind outcome and
// the identity-check session values (:15-17, :170-176).
//
// The bind itself is the caller's network call; these functions decide
// whether to bind and what the outcome means.

import { LDAP_IDENTITY_CHECK_TIMEOUT } from './config';
import type { SelectedLdapEntry } from './entry';

export interface LdapBindRequest {
  readonly dn: string;
  readonly password: string;
}

export type LdapAuthenticationPlan =
  | { readonly kind: 'skip'; readonly reason: 'empty-password' | 'no-entry' }
  | {
      readonly kind: 'bind';
      readonly request: LdapBindRequest;
      readonly entry: SelectedLdapEntry;
    };

export interface PlanLdapAuthenticationInput {
  readonly password: string | null | undefined;
  readonly entry: SelectedLdapEntry | null;
}

/**
 * _authenticate (res_company_ldap.py:155-160): a blank password is refused
 * before anything else, to prevent an unauthenticated bind with a valid DN
 * (RFC 4513 section 6.3.1), and no entry means no bind.
 */
export function planLdapAuthentication(input: PlanLdapAuthenticationInput): LdapAuthenticationPlan {
  if (!input.password) {
    return { kind: 'skip', reason: 'empty-password' };
  }
  if (!input.entry) {
    return { kind: 'skip', reason: 'no-entry' };
  }
  return {
    kind: 'bind',
    request: { dn: input.entry.dn, password: input.password },
    entry: input.entry,
  };
}

/** The identity-check entry stored in the session (res_company_ldap.py:172-176). */
export interface LdapIdentityCheckEntry {
  readonly db: string;
  readonly ldap_id: number;
  readonly dn: string;
}

/** The two session values written after a successful bind (res_company_ldap.py:171-176). */
export interface LdapIdentityCheckSession {
  readonly last: number;
  readonly entry: LdapIdentityCheckEntry;
}

export interface BuildLdapIdentityCheckInput {
  readonly db: string;
  readonly ldapId: number;
  readonly dn: string;
  /** time.time(), in seconds. */
  readonly now: number;
}

/** _authenticate (res_company_ldap.py:170-176): what a request session stores. */
export function buildLdapIdentityCheck(
  input: BuildLdapIdentityCheckInput,
): LdapIdentityCheckSession {
  return {
    last: input.now,
    entry: { db: input.db, ldap_id: input.ldapId, dn: input.dn },
  };
}

/**
 * Dictionary equality of the stored entry and the expected one
 * (res_company_ldap.py:272-276): same keys and same values.
 */
export function sameIdentityCheckEntry(
  stored: LdapIdentityCheckEntry | null | undefined,
  expected: LdapIdentityCheckEntry,
): boolean {
  if (!stored) {
    return false;
  }
  const storedKeys = Object.keys(stored);
  const expectedKeys = Object.keys(expected);
  if (storedKeys.length !== expectedKeys.length) {
    return false;
  }
  return expectedKeys.every(
    (key) =>
      Object.hasOwn(stored, key) &&
      (stored as unknown as Record<string, unknown>)[key] ===
        (expected as unknown as Record<string, unknown>)[key],
  );
}

export interface IdentityCheckFreshness {
  /** request.session.get(LDAP_IDENTITY_CHECK_LAST, 0). */
  readonly last: number | null | undefined;
  readonly now: number;
  /** Defaults to LDAP_IDENTITY_CHECK_TIMEOUT. */
  readonly timeout?: number;
}

/**
 * _change_password (res_company_ldap.py:271): an identity check is fresh
 * while `last > now - timeout`; a missing value counts as 0 and is stale.
 */
export function isIdentityCheckFresh(input: IdentityCheckFreshness): boolean {
  const timeout = input.timeout ?? LDAP_IDENTITY_CHECK_TIMEOUT;
  return (input.last ?? 0) > input.now - timeout;
}

export type LdapBindOutcome = 'success' | 'invalid-credentials' | 'ldap-error';

export type LdapAuthentication =
  | {
      readonly kind: 'authenticated';
      readonly entry: SelectedLdapEntry;
      readonly identityCheck: LdapIdentityCheckSession | null;
    }
  | {
      readonly kind: 'rejected';
      readonly reason: 'empty-password' | 'no-entry' | 'invalid-credentials' | 'ldap-error';
    };

export interface ResolveLdapBindInput {
  readonly plan: LdapAuthenticationPlan;
  readonly outcome: LdapBindOutcome;
  /** The session values, when a request exists; Odoo writes none otherwise. */
  readonly identityCheck?: LdapIdentityCheckSession | null;
}

/**
 * _authenticate (res_company_ldap.py:161-177): a successful bind returns the
 * entry, INVALID_CREDENTIALS and any other LDAP error return no entry. A
 * skipped plan never binds, so its outcome is not consulted.
 */
export function resolveLdapBind(input: ResolveLdapBindInput): LdapAuthentication {
  if (input.plan.kind === 'skip') {
    return { kind: 'rejected', reason: input.plan.reason };
  }
  if (input.outcome === 'success') {
    return {
      kind: 'authenticated',
      entry: input.plan.entry,
      identityCheck: input.identityCheck ?? null,
    };
  }
  return {
    kind: 'rejected',
    reason: input.outcome === 'invalid-credentials' ? 'invalid-credentials' : 'ldap-error',
  };
}
