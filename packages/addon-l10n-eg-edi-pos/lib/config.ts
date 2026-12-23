/**
 * The POS ETA credentials `pos.config` holds
 * (l10n_eg_edi_pos/models/pos_config.py:12-19). Odoo's unset Char/Boolean is
 * `False`; here an unset credential is `null` (or an empty string, which Odoo
 * also treats as missing).
 */
export interface EtaPosCredentials {
  readonly clientId: string | null | undefined;
  readonly clientSecret: string | null | undefined;
  readonly serialNumber: string | null | undefined;
}

export interface EtaAuthRequestBody {
  readonly grant_type: 'client_credentials';
  readonly client_id: string | null;
  readonly client_secret: string | null;
}

export interface EtaAuthRequestHeader {
  readonly posserial: string | null;
  readonly pososversion: 'os';
  readonly posmodelframework: '1';
  readonly presharedkey: string | null;
  readonly 'Content-Type': 'application/x-www-form-urlencoded';
}

export interface EtaAuthRequest {
  readonly body: EtaAuthRequestBody;
  readonly header: EtaAuthRequestHeader;
}

const orNull = (value: string | null | undefined): string | null => value ?? null;

/**
 * `pos.config._l10n_eg_edi_pos_build_auth_request`
 * (models/pos_config.py:41-63): the client-credentials body and the POS
 * identification headers, including the client id as `presharedkey`.
 */
export function buildEtaAuthRequest(credentials: EtaPosCredentials): EtaAuthRequest {
  return {
    body: {
      grant_type: 'client_credentials',
      client_id: orNull(credentials.clientId),
      client_secret: orNull(credentials.clientSecret),
    },
    header: {
      posserial: orNull(credentials.serialNumber),
      pososversion: 'os',
      posmodelframework: '1',
      presharedkey: orNull(credentials.clientId),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  };
}

/**
 * `pos.config._l10n_eg_edi_pos_check_credentials`
 * (models/pos_config.py:96-109): one message per missing credential, in field
 * order.
 */
export function checkEtaCredentials(credentials: EtaPosCredentials): string[] {
  const errors: string[] = [];
  if (!credentials.clientId) errors.push('ETA Client ID is missing.');
  if (!credentials.clientSecret) errors.push('ETA Client Secret is missing.');
  if (!credentials.serialNumber) errors.push('POS Serial Number is missing.');
  return errors;
}

/** Odoo's unset Boolean/Datetime is `False`; here it is `null`. */
export interface EtaTokenCacheEntry {
  readonly accessToken: string | null | undefined;
  readonly expiry: Date | null | undefined;
}

export interface EtaTokenCacheInput extends EtaTokenCacheEntry {
  readonly now: Date;
  /** Odoo's hard-coded 60 seconds (models/pos_config.py:36). */
  readonly marginSeconds?: number;
}

/**
 * The cache branch of `pos.config._l10n_eg_edi_pos_get_token`
 * (models/pos_config.py:27-39): a token is reused only when both values are set
 * and the expiry is strictly more than 60 seconds away. `datetime.now()` is
 * naive local time in Odoo; the caller passes the same clock as a `Date`.
 */
export function isEtaTokenUsable(input: EtaTokenCacheInput): boolean {
  const marginSeconds = input.marginSeconds ?? 60;
  if (!input.accessToken || !input.expiry) return false;
  return input.expiry.getTime() > input.now.getTime() + marginSeconds * 1000;
}

/**
 * `int()` semantics for `expires_in` (models/pos_config.py:84-87): booleans are
 * 0/1, numbers truncate, integer strings (surrounding whitespace allowed) parse,
 * anything else raises in Python and is null here.
 */
function toPythonInt(value: unknown): number | null {
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.trunc(value) : null;
  }
  if (typeof value === 'string' && /^[+-]?\d(?:_?\d)*$/.test(value.trim())) {
    return Number(value.trim().replaceAll('_', ''));
  }
  return null;
}

export type EtaAuthPlan =
  | { readonly token: string; readonly expiry: Date; readonly error: null }
  | { readonly token: ''; readonly expiry: null; readonly error: unknown };

/**
 * The response handling of `pos.config._l10n_eg_edi_pos_authenticate`
 * (models/pos_config.py:65-94): an `error` entry (or no `access_token`) fails
 * with that error or the missing-token message; an unusable `expires_in` fails
 * with the missing-expiry message; otherwise the token and `now + expires_in`
 * are returned for caching.
 */
export function planEtaAuthResponse(data: Record<string, unknown>, now: Date): EtaAuthPlan {
  const error = data.error;
  if (error || !('access_token' in data)) {
    return {
      token: '',
      expiry: null,
      error: error || 'ETA authentication response is missing the access token.',
    };
  }
  const expiresIn = 'expires_in' in data ? toPythonInt(data.expires_in) : null;
  if (expiresIn === null) {
    return {
      token: '',
      expiry: null,
      error: 'ETA authentication response is missing a valid expires_in.',
    };
  }
  return {
    token: String(data.access_token),
    expiry: new Date(now.getTime() + expiresIn * 1000),
    error: null,
  };
}

export interface PosConfigReadExtrasInput {
  /** `read_records` is non-empty. */
  readonly hasRecords: boolean;
  /** `self.env.company.country_id.code` (the company country, not the fiscal one). */
  readonly companyCountryCode: string | null | undefined;
  /** `self.env.company._get_invoicing_threshold()` (res_company.py:39-40). */
  readonly invoicingThreshold: number;
}

/**
 * `pos.config._load_pos_data_read` (models/pos_config.py:21-25): the loaded POS
 * config row carries the invoicing threshold only for an EG company.
 */
export function posConfigReadExtras(input: PosConfigReadExtrasInput): {
  _l10n_eg_edi_invoicing_threshold?: number;
} {
  if (input.hasRecords && input.companyCountryCode === 'EG') {
    return { _l10n_eg_edi_invoicing_threshold: input.invoicingThreshold };
  }
  return {};
}
