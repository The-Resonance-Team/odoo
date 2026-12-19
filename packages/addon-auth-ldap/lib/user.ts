// _get_or_create_user (res_company_ldap.py:235-262) and the login
// normalization it applies (:246).
//
// The SELECT on res_users and the create/copy are the caller's; this module
// plans them from the looked-up user and the configuration.

import { mapLdapAttributes, type LdapUserValues, type SelectedLdapEntry } from './entry';

/**
 * _get_or_create_user (res_company_ldap.py:246): the login is lowercased and
 * stripped before both the lookup and the values. JavaScript trim matches
 * Python strip for ordinary ASCII and Unicode whitespace.
 */
export function normalizeLdapLogin(login: string): string {
  return login.toLowerCase().trim();
}

export interface ExistingLdapUser {
  readonly id: number;
  readonly active: boolean;
}

export interface PlanGetOrCreateUserInput {
  readonly login: string;
  /** The row `SELECT id, active FROM res_users WHERE lower(login)=%s` found. */
  readonly existingUser: ExistingLdapUser | null;
  readonly createUser: boolean;
  /** `conf['user'][0]`, the template user, or null. */
  readonly templateUserId: number | null;
  /** `conf['company'][0]`. */
  readonly companyId: number;
  readonly entry: SelectedLdapEntry;
}

export type GetOrCreateUserPlan =
  | { readonly kind: 'existing'; readonly userId: number }
  | { readonly kind: 'create'; readonly values: LdapUserValues }
  | {
      readonly kind: 'copy-template';
      readonly templateUserId: number;
      /** Odoo sets active True before copying the template user (:257). */
      readonly values: LdapUserValues & { readonly active: true };
    }
  | { readonly kind: 'denied'; readonly message: string };

/** The AccessDenied text of _get_or_create_user (res_company_ldap.py:262). */
export const LDAP_NO_LOCAL_USER_MESSAGE =
  'No local user found for LDAP login and not configured to create one';

/**
 * _get_or_create_user (res_company_ldap.py:246-262): an existing active user
 * is returned; an existing inactive user is denied even when create_user is
 * set (Odoo's elif); without a user, creation uses the mapped values and
 * copies the template user when one is configured, forcing it active.
 */
export function planGetOrCreateUser(input: PlanGetOrCreateUserInput): GetOrCreateUserPlan {
  const login = normalizeLdapLogin(input.login);
  if (input.existingUser) {
    if (input.existingUser.active) {
      return { kind: 'existing', userId: input.existingUser.id };
    }
  } else if (input.createUser) {
    const commonName = input.entry.attributes.cn?.[0];
    if (commonName === undefined) {
      // Odoo raises KeyError/IndexError on a missing cn value (:227).
      throw new Error("LDAP entry has no 'cn' attribute value");
    }
    const values = mapLdapAttributes({
      login,
      companyId: input.companyId,
      commonName,
    });
    if (input.templateUserId !== null) {
      return {
        kind: 'copy-template',
        templateUserId: input.templateUserId,
        values: { ...values, active: true },
      };
    }
    return { kind: 'create', values };
  }
  return { kind: 'denied', message: LDAP_NO_LOCAL_USER_MESSAGE };
}
