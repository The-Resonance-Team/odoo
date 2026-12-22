// Pure ANAF OAuth token behavior of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/res_company.py
//   _compute_l10n_ro_edi_callback_url :34-41
//   _l10n_ro_edi_process_token_response :67-90
//   _l10n_ro_edi_refresh_access_token :92-115 (request values)
// odoo-old/addons/l10n_ro_edi/controllers/main.py
//   authorize :15-30
//   callback  :33-97 (token request values)
//
// No HTTP and no company writes: the caller performs the request and stores
// the returned values.

export const ANAF_AUTHORIZE_URL = 'https://logincert.anaf.ro/anaf-oauth2/v1/authorize';
export const ANAF_TOKEN_URL = 'https://logincert.anaf.ro/anaf-oauth2/v1/token';

/** _compute_l10n_ro_edi_callback_url (res_company.py:34-41). */
export function getCallbackUrl(
  baseUrl: string,
  companyId: number,
  countryCode?: string | null,
): string | false {
  return countryCode === 'RO' ? `${baseUrl}/l10n_ro_edi/callback/${companyId}` : false;
}

export interface AuthorizationUrlInput {
  readonly clientId: string;
  readonly redirectUri: string;
}

/** Python urllib.parse.urlencode / quote_plus for the ASCII OAuth values. */
function urlEncode(params: Readonly<Record<string, string>>): string {
  const quote = (value: string) =>
    encodeURIComponent(value)
      .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
      .replace(/%20/g, '+');
  return Object.entries(params)
    .map(([key, value]) => `${quote(key)}=${quote(value)}`)
    .join('&');
}

/** authorize (controllers/main.py:21-29): the ANAF authorization redirect URL. */
export function buildAnafAuthorizationUrl(input: AuthorizationUrlInput): string {
  const params = urlEncode({
    response_type: 'code',
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    token_content_type: 'jwt',
  });
  return `${ANAF_AUTHORIZE_URL}?${params}`;
}

export interface AuthorizationCodeTokenInput {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly code: string;
  readonly redirectUri: string;
}

/** callback token request (controllers/main.py:44-60). */
export function buildAuthorizationCodeTokenRequest(input: AuthorizationCodeTokenInput): {
  url: string;
  headers: Record<string, string>;
  data: Record<string, string>;
} {
  return {
    url: ANAF_TOKEN_URL,
    headers: {
      accept: 'application/json',
      'user-agent': 'Odoo (http://www.odoo.com/contactus)',
    },
    data: {
      grant_type: 'authorization_code',
      client_id: input.clientId,
      client_secret: input.clientSecret,
      code: input.code,
      access_key: input.code,
      redirect_uri: input.redirectUri,
      token_content_type: 'jwt',
    },
  };
}

export interface RefreshTokenInput {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly refreshToken: string;
}

/** _l10n_ro_edi_refresh_access_token request (res_company.py:99-113). */
export function buildRefreshTokenRequest(input: RefreshTokenInput): {
  url: string;
  headers: Record<string, string>;
  data: Record<string, string>;
} {
  return {
    url: ANAF_TOKEN_URL,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    data: {
      grant_type: 'refresh_token',
      refresh_token: input.refreshToken,
      client_id: input.clientId,
      client_secret: input.clientSecret,
    },
  };
}

/**
 * dateutil.relativedelta(years=n), as used for the refresh expiry at
 * res_company.py:76 and :88: the day is clamped to the target month's last day.
 */
export function addYears(date: Date, years: number): Date {
  const result = new Date(date.getTime());
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCFullYear(result.getUTCFullYear() + years);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** base64.b64decode(validate=True) with the URL-safe alphabet. */
function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (!/^[A-Za-z0-9+/]*$/.test(normalized)) {
    throw new Error('Invalid base64');
  }
  if (normalized.length % 4 === 1) {
    throw new Error('Invalid base64 padding');
  }
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of normalized) {
    buffer = (buffer << 6) | BASE64_ALPHABET.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return Uint8Array.from(bytes);
}

/** UTF-8 decode, so a JSON payload with non-ASCII claims survives. */
function utf8Decode(bytes: Uint8Array): string {
  let result = '';
  for (let index = 0; index < bytes.length;) {
    const first = bytes[index++];
    if (first < 0x80) {
      result += String.fromCharCode(first);
    } else if (first < 0xe0) {
      result += String.fromCharCode(((first & 0x1f) << 6) | (bytes[index++] & 0x3f));
    } else if (first < 0xf0) {
      result += String.fromCharCode(
        ((first & 0x0f) << 12) | ((bytes[index++] & 0x3f) << 6) | (bytes[index++] & 0x3f),
      );
    } else {
      const codePoint =
        ((first & 0x07) << 18) |
        ((bytes[index++] & 0x3f) << 12) |
        ((bytes[index++] & 0x3f) << 6) |
        (bytes[index++] & 0x3f);
      result += String.fromCodePoint(codePoint);
    }
  }
  return result;
}

function base64UrlDecode(value: string): string {
  return utf8Decode(base64UrlToBytes(value));
}

/**
 * Decode the JWT payload (res_company.py:73-80): the middle dot-separated
 * part, base64url with padding, UTF-8 JSON. Throws on bad input.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> {
  const parts = token.split('.');
  if (parts.length < 2 || !parts[1]) {
    throw new Error('Invalid JWT');
  }
  return JSON.parse(base64UrlDecode(parts[1])) as Record<string, unknown>;
}

export type TokenResponsePlan =
  | {
      readonly ok: true;
      readonly accessToken: string;
      readonly refreshToken: string;
      /** datetime.fromtimestamp(exp), a local instant. */
      readonly accessExpiryDate: Date;
      /** now + relativedelta(years=3), a naive local datetime. */
      readonly refreshExpiryDate: Date;
    }
  | { readonly ok: false; readonly error: 'token-not-found'; readonly response: unknown }
  | { readonly ok: false; readonly error: 'invalid-token-payload' };

export interface TokenResponseInput {
  readonly responseJson: unknown;
  readonly now: Date;
}

/**
 * _l10n_ro_edi_process_token_response (res_company.py:67-90): both tokens are
 * required, the access expiry comes from the JWT exp claim and the refresh
 * expiry is three years from now. Odoo raises a ValidationError for a missing
 * token and lets decoding errors escape; the port returns them.
 */
export function parseTokenResponse(input: TokenResponseInput): TokenResponsePlan {
  const response = input.responseJson;
  if (
    !response ||
    typeof response !== 'object' ||
    !('access_token' in response) ||
    !('refresh_token' in response)
  ) {
    return { ok: false, error: 'token-not-found', response };
  }
  const { access_token: accessToken, refresh_token: refreshToken } = response as {
    access_token: string;
    refresh_token: string;
  };
  try {
    const payload = decodeJwtPayload(accessToken);
    const exp = payload.exp;
    if (typeof exp !== 'number' || !Number.isFinite(exp)) {
      return { ok: false, error: 'invalid-token-payload' };
    }
    return {
      ok: true,
      accessToken,
      refreshToken,
      accessExpiryDate: new Date(exp * 1000),
      refreshExpiryDate: addYears(input.now, 3),
    };
  } catch {
    return { ok: false, error: 'invalid-token-payload' };
  }
}
