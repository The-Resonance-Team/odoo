// _change_password (res_company_ldap.py:264-291) with its identity-check
// guard (:269-278), and the res.users side that clears the local password
// (models/res_users.py:52-69).

import {
  isIdentityCheckFresh,
  sameIdentityCheckEntry,
  type LdapIdentityCheckEntry,
} from './authenticate';
import type { SelectedLdapEntry } from './entry';

export interface LdapPasswordChangeAccess {
  /** `self.env.user._is_admin()`. */
  readonly isAdmin: boolean;
  /** Whether a request is bound. */
  readonly hasRequest: boolean;
  /** `request.session.get(LDAP_IDENTITY_CHECK_LAST, 0)`. */
  readonly identityCheckLast?: number | null;
  /** `request.session.get(LDAP_IDENTITY_CHECK_ENTRY)`. */
  readonly identityCheckEntry?: LdapIdentityCheckEntry | null;
  /** The entry of the configuration and DN being changed. */
  readonly expectedEntry: LdapIdentityCheckEntry;
  /** time.time(), in seconds. */
  readonly now: number;
  readonly timeout?: number;
}

/**
 * _change_password (res_company_ldap.py:269-278): an admin always may; anyone
 * else needs a bound request whose identity check is fresh and was made for
 * this database, LDAP configuration and DN.
 */
export function canChangeLdapPassword(access: LdapPasswordChangeAccess): boolean {
  if (access.isAdmin) {
    return true;
  }
  if (!access.hasRequest) {
    return false;
  }
  if (
    !isIdentityCheckFresh({
      last: access.identityCheckLast,
      now: access.now,
      timeout: access.timeout,
    })
  ) {
    return false;
  }
  return sameIdentityCheckEntry(access.identityCheckEntry, access.expectedEntry);
}

export type LdapPasswordChangePlan =
  | { readonly kind: 'skip'; readonly reason: 'no-entry' | 'forbidden' }
  | { readonly kind: 'modify'; readonly dn: string };

export interface PlanLdapPasswordChangeInput {
  /** The entry _get_entry found for the login. */
  readonly entry: SelectedLdapEntry | null;
  readonly access: LdapPasswordChangeAccess;
}

/**
 * _change_password (res_company_ldap.py:266-278): no entry or no permission
 * means nothing is modified; otherwise the entry's DN is the modify target.
 */
export function planLdapPasswordChange(input: PlanLdapPasswordChangeInput): LdapPasswordChangePlan {
  if (!input.entry) {
    return { kind: 'skip', reason: 'no-entry' };
  }
  if (!canChangeLdapPassword(input.access)) {
    return { kind: 'skip', reason: 'forbidden' };
  }
  return { kind: 'modify', dn: input.entry.dn };
}

export type LdapModifyOutcome = 'success' | 'invalid-credentials' | 'ldap-error';

/**
 * _change_password (res_company_ldap.py:281-291): changed is only true after
 * modify_s succeeded; invalid credentials and other LDAP errors leave it
 * false, and the unbind happens only on success.
 */
export function resolveLdapPasswordModify(outcome: LdapModifyOutcome): boolean {
  return outcome === 'success';
}

export interface LdapPasswordModify {
  /** ldap.MOD_REPLACE. */
  readonly operation: 'replace';
  readonly attribute: 'userPassword';
  /** new_passwd.encode(), i.e. the UTF-8 bytes. */
  readonly value: Uint8Array;
}

/** _change_password (res_company_ldap.py:284): the modify_s change list. */
export function ldapPasswordModify(newPassword: string): readonly LdapPasswordModify[] {
  return [
    {
      operation: 'replace',
      attribute: 'userPassword',
      value: new TextEncoder().encode(newPassword),
    },
  ];
}
