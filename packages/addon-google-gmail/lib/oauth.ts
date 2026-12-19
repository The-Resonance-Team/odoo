// Pure token-state decisions of Odoo 20 google_gmail.
// Source: odoo-old/addons/google_gmail/models/google_gmail_mixin.py:16-20,
// 138-263.

import {
  DEFAULT_GMAIL_IAP_ENDPOINT,
  GMAIL_CONFIRM_PATH,
  GMAIL_IAP_ACCESS_TOKEN_PATH,
  GMAIL_TOKEN_ENDPOINT,
  GMAIL_TOKEN_REQUEST_TIMEOUT,
  GMAIL_TOKEN_VALIDITY_THRESHOLD,
} from './constants';
import { urlJoin } from './urls';

/** Log lines of _generate_oauth2_string (google_gmail_mixin.py:255-261). */
export const OAUTH2_FETCH_LOG = 'Google Gmail: fetch new access token. Expires in %i minutes';
export const OAUTH2_REUSE_LOG = 'Google Gmail: reuse existing access token. Expire in %i minutes';

export interface GmailTokenState {
  readonly accessToken: string | null;
  readonly accessTokenExpiration: number | null;
}

export type AccessTokenDecision = 'fetch' | 'reuse';

/**
 * The _generate_oauth2_string guard (google_gmail_mixin.py:243-247): fetch a
 * new token when either value is missing or the current one expires within
 * GMAIL_TOKEN_VALIDITY_THRESHOLD seconds.
 */
export function decideAccessToken(state: GmailTokenState, now: number): AccessTokenDecision {
  if (
    !state.accessToken ||
    !state.accessTokenExpiration ||
    state.accessTokenExpiration - GMAIL_TOKEN_VALIDITY_THRESHOLD < now
  ) {
    return 'fetch';
  }
  return 'reuse';
}

/** int(time.time()) + expires_in (google_gmail_mixin.py:149, 168). */
export function computeTokenExpiration(now: number, expiresIn: number): number {
  return now + expiresIn;
}

/** The SASL argument for XOAUTH2 (google_gmail_mixin.py:263). */
export function formatOauth2String(user: string, accessToken: string): string {
  return `user=${user}\u0001auth=Bearer ${accessToken}\u0001\u0001`;
}

export interface Oauth2StringInput extends GmailTokenState {
  readonly user: string;
  readonly now: number;
  readonly fetchAccessToken: () => { readonly accessToken: string; readonly expiration: number };
}

export interface Oauth2StringResult {
  readonly oauth2String: string;
  readonly accessToken: string;
  readonly accessTokenExpiration: number | null;
  readonly fetched: boolean;
  readonly logMessage: string;
  readonly logMinutes: number;
}

/**
 * _generate_oauth2_string (google_gmail_mixin.py:234-263): reuse the access
 * token while valid, otherwise fetch and keep it, then build the SASL string.
 * The write of the new token and the logger call are returned as data.
 */
export function generateOauth2String(input: Oauth2StringInput): Oauth2StringResult {
  const decision = decideAccessToken(input, input.now);
  let accessToken = input.accessToken;
  let accessTokenExpiration = input.accessTokenExpiration;
  if (decision === 'fetch') {
    const fetched = input.fetchAccessToken();
    accessToken = fetched.accessToken;
    accessTokenExpiration = fetched.expiration;
  }
  return {
    oauth2String: formatOauth2String(input.user, accessToken ?? ''),
    accessToken: accessToken ?? '',
    accessTokenExpiration,
    fetched: decision === 'fetch',
    logMessage: decision === 'fetch' ? OAUTH2_FETCH_LOG : OAUTH2_REUSE_LOG,
    logMinutes: Math.floor(((accessTokenExpiration ?? 0) - input.now) / 60),
  };
}

export type GmailTokenGrant = 'authorization_code' | 'refresh_token';

export interface GmailTokenRequestInput {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly grantType: GmailTokenGrant;
  readonly baseUrl: string;
  readonly code?: string;
  readonly refreshToken?: string;
}

export interface GmailTokenRequest {
  readonly url: string;
  readonly data: Readonly<Record<string, string>>;
  readonly timeout: number;
}

/**
 * _fetch_gmail_token request (google_gmail_mixin.py:171-200): the POST URL,
 * the form data (grant-specific values last) and the timeout. The HTTP call
 * and the !response.ok UserError are the caller's.
 */
export function buildGmailTokenRequest(input: GmailTokenRequestInput): GmailTokenRequest {
  const data: Record<string, string> = {
    client_id: input.clientId,
    client_secret: input.clientSecret,
    grant_type: input.grantType,
    redirect_uri: urlJoin(input.baseUrl, GMAIL_CONFIRM_PATH),
  };
  if (input.grantType === 'authorization_code' && input.code !== undefined) {
    data.code = input.code;
  }
  if (input.grantType === 'refresh_token' && input.refreshToken !== undefined) {
    data.refresh_token = input.refreshToken;
  }
  return { url: GMAIL_TOKEN_ENDPOINT, data, timeout: GMAIL_TOKEN_REQUEST_TIMEOUT };
}

export type GmailAccessTokenSource = 'oauth' | 'iap';

/**
 * _fetch_gmail_access_token branch (google_gmail_mixin.py:158-163): IAP is
 * used when either client credential is missing.
 */
export function chooseAccessTokenSource(
  clientId: string | null | undefined,
  clientSecret: string | null | undefined,
): GmailAccessTokenSource {
  return !clientId || !clientSecret ? 'iap' : 'oauth';
}

/** The JSON fields _fetch_gmail_token reads (google_gmail_mixin.py:146-149, 166-168). */
export interface GmailTokenApiResponse {
  readonly access_token?: string;
  readonly refresh_token?: string;
  readonly expires_in?: number;
}

export interface GmailAuthorizationCodeTokens {
  readonly refreshToken: string | null;
  readonly accessToken: string | null;
  readonly accessTokenExpiration: number | null;
}

/**
 * _fetch_gmail_refresh_token result (google_gmail_mixin.py:138-150): the
 * refresh token, the initial access token and its expiration. An absent JSON
 * key maps to null; Odoo would raise KeyError instead.
 */
export function parseAuthorizationCodeTokenResponse(
  response: GmailTokenApiResponse,
  now: number,
): GmailAuthorizationCodeTokens {
  return {
    refreshToken: response.refresh_token ?? null,
    accessToken: response.access_token ?? null,
    accessTokenExpiration:
      response.expires_in === undefined ? null : computeTokenExpiration(now, response.expires_in),
  };
}

export interface GmailAccessTokens {
  readonly accessToken: string | null;
  readonly accessTokenExpiration: number | null;
}

/**
 * _fetch_gmail_access_token result (google_gmail_mixin.py:152-169): the
 * refreshed access token and its expiration; absent keys map to null.
 */
export function parseAccessTokenResponse(
  response: GmailTokenApiResponse,
  now: number,
): GmailAccessTokens {
  return {
    accessToken: response.access_token ?? null,
    accessTokenExpiration:
      response.expires_in === undefined ? null : computeTokenExpiration(now, response.expires_in),
  };
}

export interface GmailIapAccessTokenRequest {
  readonly url: string;
  readonly params: Readonly<Record<string, string>>;
  readonly timeout: number;
}

/**
 * _fetch_gmail_access_token_iap request (google_gmail_mixin.py:202-229): the
 * GET URL (configured endpoint or the default), the query parameters and the
 * timeout. The HTTP call, its error branch and the IAP error mapping are the
 * caller's; the response shape Odoo unpacks at :248 is not documented upstream.
 */
export function buildGmailIapAccessTokenRequest(input: {
  readonly endpoint?: string | null;
  readonly refreshToken: string;
  readonly databaseUuid: string;
}): GmailIapAccessTokenRequest {
  return {
    url: urlJoin(input.endpoint || DEFAULT_GMAIL_IAP_ENDPOINT, GMAIL_IAP_ACCESS_TOKEN_PATH),
    params: { refresh_token: input.refreshToken, db_uuid: input.databaseUuid },
    timeout: GMAIL_TOKEN_REQUEST_TIMEOUT,
  };
}
