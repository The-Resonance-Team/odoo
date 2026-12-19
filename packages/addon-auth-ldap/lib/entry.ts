// _get_entry result selection and _map_ldap_attributes
// (res_company_ldap.py:124-139 and :216-233).

/** Attributes as python-ldap returns them: attribute name to its values. */
export type LdapAttributeMap = Readonly<Record<string, readonly string[]>>;

/** One python-ldap search result: (dn, attributes). */
export type LdapSearchResult = readonly [dn: string, attributes: LdapAttributeMap];

export interface SelectedLdapEntry {
  readonly dn: string;
  readonly attributes: LdapAttributeMap;
}

/**
 * _get_entry (res_company_ldap.py:133-139): results without a DN are dropped,
 * and only exactly one remaining result is a valid entry. Zero or several
 * matches give no entry, which callers treat as an unknown login.
 */
export function selectLdapEntry(results: readonly LdapSearchResult[]): SelectedLdapEntry | null {
  const withDn = results.filter(([dn]) => dn);
  if (withDn.length !== 1) {
    return null;
  }
  const [dn, attributes] = withDn[0];
  return { dn, attributes };
}

/**
 * odoo.tools.single_email_re (odoo/tools/mail.py:804), used by
 * _map_ldap_attributes. Python's re.match anchors at the start; the pattern
 * itself anchors both ends, so RegExp.test is equivalent.
 */
export const SINGLE_EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}$/;

/** The res.users values _map_ldap_attributes composes. */
export interface LdapUserValues {
  readonly name: string;
  readonly login: string;
  readonly company_id: number;
  readonly email?: string;
}

export interface MapLdapAttributesInput {
  readonly login: string;
  /** `conf['company'][0]`, the company id of the LDAP configuration. */
  readonly companyId: number;
  /** `ldap_entry[1]['cn'][0]`: the first common-name value, decoded by the caller. */
  readonly commonName: string;
}

/**
 * _map_ldap_attributes (res_company_ldap.py:216-233): name from the first
 * `cn` value, the login unchanged and the configuration's company; the login
 * doubles as the email only when it is a single valid email address.
 */
export function mapLdapAttributes(input: MapLdapAttributesInput): LdapUserValues {
  const values: { name: string; login: string; company_id: number; email?: string } = {
    name: input.commonName,
    login: input.login,
    company_id: input.companyId,
  };
  if (SINGLE_EMAIL_RE.test(input.login)) {
    values.email = input.login;
  }
  return values;
}
