// Pure port of the SInvoice credential and access-token decisions of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/res_company.py
//   ResCompany._l10n_vn_edi_get_credentials_company :36-47
//   ResCompany._l10n_vn_edi_get_access_token         :49-75
// (Odoo 20 @ 67611077d3ee).
// The API call, the ORM write and the company recordset stay in the caller.

/** The credential-bearing fields of one company, read without access rights. */
export interface CompanyCredentials {
  readonly id: number;
  readonly username: string | null;
  readonly password: string | null;
  readonly token: string | null;
  readonly tokenExpiry: Date | null;
}

export interface CredentialsCompanyInput {
  readonly company: CompanyCredentials;
  /** `company.parent_ids`, in Odoo recordset order. */
  readonly parents: readonly CompanyCredentials[];
}

/**
 * _l10n_vn_edi_get_credentials_company (res_company.py:36-47): the company
 * itself when it holds both a username and a password, otherwise the last
 * parent company that does. Odoo returns an empty recordset when none does;
 * null models that.
 */
export function credentialsCompany(input: CredentialsCompanyInput): CompanyCredentials | null {
  const { company, parents } = input;
  if (company.username && company.password) {
    return company;
  }
  const withCredentials = parents.filter((parent) => parent.username && parent.password);
  return withCredentials.length ? withCredentials[withCredentials.length - 1]! : null;
}

/**
 * The validity test of _l10n_vn_edi_get_access_token (res_company.py:52-54):
 * a stored token is reused while its expiry is still in the future.
 */
export function isAccessTokenValid(token: string | null, expiry: Date | null, now: Date): boolean {
  return Boolean(token) && expiry !== null && expiry.getTime() > now.getTime();
}

export type TokenResponseResult =
  | { readonly kind: 'ok'; readonly token: string; readonly expiry: Date }
  | { readonly kind: 'error'; readonly error: string };

/**
 * Python int() of the expires_in value: integral floats truncate, numeric
 * strings must be integers. Returns null where Python raises ValueError.
 */
function pythonInt(value: string | number | undefined): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.trunc(value) : null;
  }
  if (typeof value === 'string' && /^[+-]?\d+$/.test(value.trim())) {
    return Number.parseInt(value, 10);
  }
  return null;
}

/**
 * The response handling of _l10n_vn_edi_get_access_token
 * (res_company.py:57-75): a missing access_token and an unparsable
 * expires_in produce Odoo's two user-facing messages; a valid answer yields
 * the token and its expiry, computed from now plus expires_in seconds. Odoo
 * would raise KeyError on a missing expires_in; here it is the parse error.
 */
export function parseTokenResponse(
  tokenData: { readonly access_token?: string; readonly expires_in?: string | number },
  now: Date,
): TokenResponseResult {
  if (!tokenData.access_token) {
    return { kind: 'error', error: 'Connection to the API failed, please try again later.' };
  }
  const expiresIn = pythonInt(tokenData.expires_in);
  if (expiresIn === null) {
    return { kind: 'error', error: 'Error while parsing API answer. Please try again later.' };
  }
  return {
    kind: 'ok',
    token: tokenData.access_token,
    expiry: new Date(now.getTime() + expiresIn * 1000),
  };
}
