// Connection decisions of res.company.ldap._connect (res_company_ldap.py:105-122)
// and the master-bind credentials and result handling of _query (:179-214).
//
// The socket, the LDAP library object and the option side effects are the
// caller's; these functions return what Odoo would set.

import { LDAP_CONFIG_DEFAULTS } from './config';

/**
 * _connect (res_company_ldap.py:114): the URI is always the plain ldap
 * scheme, the server address and the integer port.
 */
export function buildLdapUri(
  server: string = LDAP_CONFIG_DEFAULTS.ldapServer,
  port: number = LDAP_CONFIG_DEFAULTS.ldapServerPort,
): string {
  return `ldap://${server}:${port}`;
}

/**
 * str2bool followed by ir.config_parameter.get_bool semantics
 * (odoo/tools/misc.py:439-467, odoo/addons/base/models/ir_config_parameter.py:100-105,
 * 132-161): an unset, empty or unrecognized value yields the default; the
 * recognized words are case-insensitive.
 */
export function odooBool(value: string | null | undefined, defaultValue: boolean): boolean {
  if (value === null || value === undefined || value === '') {
    return defaultValue;
  }
  const lowered = value.toLowerCase();
  if (['y', 'yes', '1', 'true', 't', 'on'].includes(lowered)) {
    return true;
  }
  if (['n', 'no', '0', 'false', 'f', 'off'].includes(lowered)) {
    return false;
  }
  return defaultValue;
}

/**
 * _connect (res_company_ldap.py:117-119): the auth_ldap.disable_chase_ref
 * parameter defaults to True, so referrals are disabled unless it is set to
 * a false value.
 */
export function shouldDisableReferrals(disableChaseRefParam: string | null | undefined): boolean {
  return odooBool(disableChaseRefParam, true);
}

export interface LdapConnectionConfig {
  readonly ldapServer: string;
  readonly ldapServerPort: number;
  readonly ldapTls: boolean;
  /** Raw auth_ldap.disable_chase_ref parameter value, or null when unset. */
  readonly disableChaseRefParam: string | null;
}

export interface LdapConnectionOptions {
  readonly uri: string;
  /** Set OPT_REFERRALS to OPT_OFF when true. */
  readonly disableReferrals: boolean;
  /** Call start_tls_s() before binding when true. */
  readonly startTls: boolean;
}

/** _connect (res_company_ldap.py:114-122) as plain values. */
export function ldapConnectionOptions(config: LdapConnectionConfig): LdapConnectionOptions {
  return {
    uri: buildLdapUri(config.ldapServer, config.ldapServerPort),
    disableReferrals: shouldDisableReferrals(config.disableChaseRefParam),
    startTls: config.ldapTls,
  };
}

export interface LdapQueryBindInput {
  readonly bindDn: string | false | null | undefined;
  readonly password: string | false | null | undefined;
}

/**
 * _query (res_company_ldap.py:205-207): the master bind falls back to the
 * empty string for both the bind DN and the password, which is how anonymous
 * and unauthenticated binds are expressed.
 */
export function ldapQueryBindCredentials(input: LdapQueryBindInput): {
  readonly bindDn: string;
  readonly password: string;
} {
  return { bindDn: input.bindDn || '', password: input.password || '' };
}

/** _query (res_company_ldap.py:208): subtree scope and a 60 second timeout. */
export const LDAP_SEARCH_TIMEOUT_SECONDS = 60;

export type LdapQueryError = 'invalid-credentials' | 'ldap-error';

/**
 * _query (res_company_ldap.py:202-214): results start empty and stay empty
 * when the bind or the search raises an LDAP error; only those two error
 * kinds are caught, anything else propagates in Odoo.
 */
export function resolveLdapQueryResults<T>(
  results: readonly T[],
  error: LdapQueryError | null = null,
): readonly T[] {
  return error ? [] : results;
}
