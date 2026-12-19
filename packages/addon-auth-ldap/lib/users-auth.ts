// res.users extensions (models/res_users.py:13-61): the LDAP fallbacks of
// _login and _check_credentials, and _change_password's LDAP-first decision.

import type { SelectedLdapEntry } from './entry';

export interface LdapAuthResult {
  readonly uid: number;
  readonly auth_method: 'ldap';
  readonly mfa: 'default';
}

/** _login/_check_credentials (models/res_users.py:27-31, 45-49): the result dict. */
export function ldapAuthResult(uid: number): LdapAuthResult {
  return { uid, auth_method: 'ldap', mfa: 'default' };
}

export type LdapLoginPlan =
  | { readonly kind: 'rethrow' }
  | {
      readonly kind: 'ldap';
      readonly configIndex: number;
      readonly entry: SelectedLdapEntry;
    };

export interface PlanLdapLoginInput {
  /** The SELECT found a res_users row for the lowercased login. */
  readonly localUserExists: boolean;
  /** _authenticate results, in LDAP configuration order. */
  readonly entries: readonly (SelectedLdapEntry | null)[];
}

/**
 * _login (models/res_users.py:16-32): after the local login is denied, an
 * existing local user re-raises immediately; otherwise the first configuration
 * that authenticates wins and the caller creates or finds its user. No match
 * re-raises.
 */
export function planLdapLogin(input: PlanLdapLoginInput): LdapLoginPlan {
  if (input.localUserExists) {
    return { kind: 'rethrow' };
  }
  for (let index = 0; index < input.entries.length; index += 1) {
    const entry = input.entries[index];
    if (entry) {
      return { kind: 'ldap', configIndex: index, entry };
    }
  }
  return { kind: 'rethrow' };
}

export interface PlanLdapCheckCredentialsInput {
  /** `credential['type']`. */
  readonly type: string;
  /** `credential.get('password')`. */
  readonly password: string | null | undefined;
  /** `env['interactive']`. */
  readonly interactive: boolean;
  /** `self.env.user._rpc_api_keys_only()`. */
  readonly rpcApiKeysOnly: boolean;
  readonly userActive: boolean;
  /** _authenticate results for the user's login, in configuration order. */
  readonly entries: readonly (SelectedLdapEntry | null)[];
}

export type LdapCredentialPlan =
  | { readonly kind: 'rethrow' }
  | { readonly kind: 'ldap'; readonly configIndex: number };

/**
 * _check_credentials (models/res_users.py:37-50): only a non-empty password
 * credential can fall back to LDAP, and only when interactive or the user has
 * no RPC API key restriction and is active; the first authenticating
 * configuration wins, anything else re-raises.
 */
export function planLdapCheckCredentials(input: PlanLdapCheckCredentialsInput): LdapCredentialPlan {
  if (!(input.type === 'password' && input.password)) {
    return { kind: 'rethrow' };
  }
  const passwdAllowed = input.interactive || !input.rpcApiKeysOnly;
  if (passwdAllowed && input.userActive) {
    for (let index = 0; index < input.entries.length; index += 1) {
      if (input.entries[index]) {
        return { kind: 'ldap', configIndex: index };
      }
    }
  }
  return { kind: 'rethrow' };
}

export type UserPasswordChangePlan =
  | {
      readonly kind: 'ldap';
      readonly configIndex: number;
      readonly logMessage: string;
      readonly clearLocalPassword: true;
    }
  | { readonly kind: 'super' };

export interface PlanUserPasswordChangeInput {
  readonly newPassword: string | null | undefined;
  readonly login: string;
  /** _change_password results, in LDAP configuration order. */
  readonly ldapChanged: readonly boolean[];
}

/**
 * _change_password (models/res_users.py:52-61): with a new password, the
 * first LDAP configuration that changed it logs the LDAP change and clears
 * the local password; otherwise the super implementation runs. The log line
 * is the `LDAP password change for '<login>'` prefix asserted by Odoo's test;
 * base's `_log_change_password` adds ids, actor and IP (base res_users.py:1052-1062).
 */
export function planUserPasswordChange(input: PlanUserPasswordChangeInput): UserPasswordChangePlan {
  if (input.newPassword) {
    const configIndex = input.ldapChanged.findIndex((changed) => changed);
    if (configIndex !== -1) {
      return {
        kind: 'ldap',
        configIndex,
        logMessage: `LDAP password change for '${input.login}'`,
        clearLocalPassword: true,
      };
    }
  }
  return { kind: 'super' };
}
