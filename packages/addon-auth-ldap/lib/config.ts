// Configuration surface of res.company.ldap (Odoo 20 auth_ldap).
// Source: odoo-old/addons/auth_ldap/models/res_company_ldap.py
//   identity-check session keys and timeout :15-17
//   _order, _rec_name and the field defaults :43-80
//   _get_ldap_dicts search_read             :82-103
//
// The record itself (storage, access rules, views) is caller-supplied; this
// module only carries the values Odoo declares.

/** Field defaults declared on res.company.ldap (res_company_ldap.py:46-80). */
export const LDAP_CONFIG_DEFAULTS = {
  sequence: 10,
  ldapServer: '127.0.0.1',
  ldapServerPort: 389,
  createUser: true,
} as const;

/** The fields _get_ldap_dicts reads, in Odoo order (res_company_ldap.py:90-102). */
export const LDAP_CONFIG_READ_FIELDS = [
  'id',
  'company',
  'ldap_server',
  'ldap_server_port',
  'ldap_binddn',
  'ldap_password',
  'ldap_filter',
  'ldap_base',
  'user',
  'create_user',
  'ldap_tls',
] as const;

/** _order = 'sequence' (res_company_ldap.py:43). */
export const LDAP_CONFIG_ORDER = 'sequence';

/** One leaf of an Odoo domain, e.g. ['ldap_server', '!=', false]. */
export type LdapDomainLeaf = readonly [field: string, operator: string, value: unknown];

/**
 * Search domain of _get_ldap_dicts (res_company_ldap.py:90): only records
 * with a server address.
 */
export function ldapConfigSearchDomain(): LdapDomainLeaf[] {
  return [['ldap_server', '!=', false]];
}

/** The whole search_read specification of _get_ldap_dicts (res_company_ldap.py:90-102). */
export function ldapConfigSearch(): {
  readonly domain: LdapDomainLeaf[];
  readonly fields: readonly string[];
  readonly order: string;
} {
  return {
    domain: ldapConfigSearchDomain(),
    fields: LDAP_CONFIG_READ_FIELDS,
    order: LDAP_CONFIG_ORDER,
  };
}

/** request.session key holding the last successful LDAP authentication time (res_company_ldap.py:15). */
export const LDAP_IDENTITY_CHECK_LAST = 'identity-check-last-ldap';

/** request.session key holding the LDAP entry that was authenticated (res_company_ldap.py:16). */
export const LDAP_IDENTITY_CHECK_ENTRY = 'identity-check-ldap-entry';

/** Seconds an LDAP identity check stays valid: 10 * 60 (res_company_ldap.py:17). */
export const LDAP_IDENTITY_CHECK_TIMEOUT = 10 * 60;
