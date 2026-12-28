// Pure token-state decisions of Odoo 20 microsoft_outlook.
// Source: odoo-old/addons/microsoft_outlook/models/microsoft_outlook_mixin.py:22-23, 139-258.

import {
  DEFAULT_OUTLOOK_IAP_ENDPOINT,
  OUTLOOK_COMMON_SCOPE_PREFIX,
  OUTLOOK_CONFIRM_PATH,
  OUTLOOK_DEFAULT_ENDPOINT,
  OUTLOOK_IAP_ACCESS_TOKEN_PATH,
  OUTLOOK_TOKEN_REQUEST_TIMEOUT,
  OUTLOOK_TOKEN_VALIDITY_THRESHOLD,
} from './constants';
import { urlJoin } from './urls';

/** Log lines of _generate_outlook_oauth2_string (microsoft_outlook_mixin.py:251-256). */
export const OAUTH2_FETCH_LOG =
  'Microsoft Outlook: fetch new access token. It expires in %i minutes';
export const OAUTH2_REUSE_LOG =
  'Microsoft Outlook: reuse existing access token. It expires in %i minutes';

export interface OutlookTokenState {
  readonly accessToken: string | null;
  readonly accessTokenExpiration: number | null;
}

export type AccessTokenDecision = 'fetch' | 'reuse';

/**
 * The _generate_outlook_oauth2_string guard (microsoft_outlook_mixin.py:241-245):
 * fetch a new token when either value is missing or the current one expires
 * within OUTLOOK_TOKEN_VALIDITY_THRESHOLD seconds.
 */
export function decideAccessToken(state: OutlookTokenState, now: number): AccessTokenDecision {
  if (
    !state.accessToken ||
    !state.accessTokenExpiration ||
    state.accessTokenExpiration - OUTLOOK_TOKEN_VALIDITY_THRESHOLD < now
  ) {
    return 'fetch';
  }
  return 'reuse';
}

/** int(time.time()) + expires_in (microsoft_outlook_mixin.py:151, 215). */
export function computeTokenExpiration(now: number, expiresIn: number): number {
  return now + expiresIn;
}

/** The SASL argument for XOAUTH2 (microsoft_outlook_mixin.py:258). */
export function formatOauth2String(user: string, accessToken: string): string {
  return `user=${user}\u0001auth=Bearer ${accessToken}\u0001\u0001`;
}

export interface Oauth2StringInput extends OutlookTokenState {
  readonly user: string;
  readonly now: number;
  readonly refreshToken: string | null;
  readonly fetchAccessToken: () => {
    readonly refreshToken: string | null;
    readonly accessToken: string;
    readonly expiration: number;
    readonly idToken?: string | null;
  };
}

export interface Oauth2StringResult {
  readonly oauth2String: string;
  readonly accessToken: string;
  readonly accessTokenExpiration: number | null;
  readonly refreshToken: string | null;
  readonly idToken: string | null;
  readonly fetched: boolean;
  readonly logMessage: string;
  readonly logMinutes: number;
  readonly missingRefreshToken: boolean;
}

/**
 * _generate_outlook_oauth2_string (microsoft_outlook_mixin.py:232-258): reuse
 * the access token while valid, otherwise fetch and keep it, then build the SASL
 * string. The write of the new token and the logger call are returned as data.
 * If a fetch is needed but no refresh token exists, the caller must raise the
 * same UserError as Odoo; the port reports it via `missingRefreshToken`.
 */
export function generateOauth2String(input: Oauth2StringInput): Oauth2StringResult {
  const decision = decideAccessToken(input, input.now);
  let accessToken = input.accessToken;
  let accessTokenExpiration = input.accessTokenExpiration;
  let refreshToken = input.refreshToken;
  let idToken: string | null = null;
  if (decision === 'fetch') {
    if (!input.refreshToken) {
      return {
        oauth2String: '',
        accessToken: accessToken ?? '',
        accessTokenExpiration,
        refreshToken,
        idToken,
        fetched: false,
        logMessage: OAUTH2_FETCH_LOG,
        logMinutes: 0,
        missingRefreshToken: true,
      };
    }
    const fetched = input.fetchAccessToken();
    refreshToken = fetched.refreshToken;
    accessToken = fetched.accessToken;
    accessTokenExpiration = fetched.expiration;
    idToken = fetched.idToken ?? null;
  }
  return {
    oauth2String: formatOauth2String(input.user, accessToken ?? ''),
    accessToken: accessToken ?? '',
    accessTokenExpiration,
    refreshToken,
    idToken,
    fetched: decision === 'fetch',
    logMessage: decision === 'fetch' ? OAUTH2_FETCH_LOG : OAUTH2_REUSE_LOG,
    logMinutes: Math.floor(((accessTokenExpiration ?? 0) - input.now) / 60),
    missingRefreshToken: false,
  };
}

export type OutlookTokenGrant = 'authorization_code' | 'refresh_token';

export interface OutlookTokenRequestInput {
  readonly microsoftEndpoint: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly grantType: OutlookTokenGrant;
  readonly baseUrl: string;
  readonly outlookScope: string;
  readonly code?: string;
  readonly refreshToken?: string;
}

export interface OutlookTokenRequest {
  readonly url: string;
  readonly data: Readonly<Record<string, string>>;
  readonly timeout: number;
}

/** Build the full Outlook scope (microsoft_outlook_mixin.py:68, 171). */
export function buildOutlookScope(modelScope: string): string {
  return `${OUTLOOK_COMMON_SCOPE_PREFIX} ${modelScope}`;
}

/**
 * _fetch_outlook_token request (microsoft_outlook_mixin.py:154-200): the POST
 * URL, the form data (grant-specific values last) and the timeout. The HTTP
 * call and the !response.ok UserError are the caller's.
 */
export function buildOutlookTokenRequest(input: OutlookTokenRequestInput): OutlookTokenRequest {
  const data: Record<string, string> = {
    client_id: input.clientId,
    client_secret: input.clientSecret,
    scope: buildOutlookScope(input.outlookScope),
    redirect_uri: urlJoin(input.baseUrl, OUTLOOK_CONFIRM_PATH),
    grant_type: input.grantType,
  };
  if (input.grantType === 'authorization_code' && input.code !== undefined) {
    data.code = input.code;
  }
  if (input.grantType === 'refresh_token' && input.refreshToken !== undefined) {
    data.refresh_token = input.refreshToken;
  }
  return {
    url: urlJoin(input.microsoftEndpoint, 'token'),
    data,
    timeout: OUTLOOK_TOKEN_REQUEST_TIMEOUT,
  };
}

export type OutlookAccessTokenSource = 'oauth' | 'iap';

/**
 * _fetch_outlook_access_token branch (microsoft_outlook_mixin.py:160-173): IAP
 * is used when either client credential is missing.
 */
export function chooseAccessTokenSource(
  clientId: string | null | undefined,
  clientSecret: string | null | undefined,
): OutlookAccessTokenSource {
  return !clientId || !clientSecret ? 'iap' : 'oauth';
}

/** The JSON fields _fetch_outlook_token reads (microsoft_outlook_mixin.py:148-152, 175-180). */
export interface OutlookTokenApiResponse {
  readonly access_token?: string;
  readonly refresh_token?: string;
  readonly expires_in?: number | string;
  readonly id_token?: string;
}

export interface OutlookAuthorizationCodeTokens {
  readonly refreshToken: string | null;
  readonly accessToken: string | null;
  readonly accessTokenExpiration: number | null;
}

/**
 * _fetch_outlook_refresh_token result (microsoft_outlook_mixin.py:139-152): the
 * refresh token, the initial access token and its expiration. Odoo does not
 * return the id_token here. An absent JSON key maps to null; Odoo would raise
 * KeyError instead.
 */
export function parseAuthorizationCodeTokenResponse(
  response: OutlookTokenApiResponse,
  now: number,
): OutlookAuthorizationCodeTokens {
  const expiresIn = response.expires_in === undefined ? undefined : Number(response.expires_in);
  return {
    refreshToken: response.refresh_token ?? null,
    accessToken: response.access_token ?? null,
    accessTokenExpiration:
      expiresIn === undefined || Number.isNaN(expiresIn)
        ? null
        : computeTokenExpiration(now, expiresIn),
  };
}

export interface OutlookAccessTokens {
  readonly refreshToken: string | null;
  readonly accessToken: string | null;
  readonly idToken: string | null;
  readonly accessTokenExpiration: number | null;
}

/**
 * _fetch_outlook_access_token direct-OAuth result (microsoft_outlook_mixin.py:154-180):
 * refresh token, access token, id_token and expiration.
 */
export function parseAccessTokenResponse(
  response: OutlookTokenApiResponse,
  now: number,
): OutlookAccessTokens {
  const expiresIn = response.expires_in === undefined ? undefined : Number(response.expires_in);
  return {
    refreshToken: response.refresh_token ?? null,
    accessToken: response.access_token ?? null,
    idToken: response.id_token ?? null,
    accessTokenExpiration:
      expiresIn === undefined || Number.isNaN(expiresIn)
        ? null
        : computeTokenExpiration(now, expiresIn),
  };
}

export interface OutlookIapAccessTokenRequest {
  readonly url: string;
  readonly params: Readonly<Record<string, string>>;
  readonly timeout: number;
}

/**
 * _fetch_outlook_access_token_iap request (microsoft_outlook_mixin.py:202-230):
 * the GET URL (configured endpoint or the default), the query parameters and the
 * timeout. The HTTP call, its error branch and the IAP error mapping are the
 * caller's; the response shape Odoo unpacks at :175-180 is not documented
 * upstream.
 */
export function buildOutlookIapAccessTokenRequest(input: {
  readonly endpoint?: string | null;
  readonly refreshToken: string;
  readonly databaseUuid: string;
}): OutlookIapAccessTokenRequest {
  return {
    url: urlJoin(input.endpoint || DEFAULT_OUTLOOK_IAP_ENDPOINT, OUTLOOK_IAP_ACCESS_TOKEN_PATH),
    params: { refresh_token: input.refreshToken, db_uuid: input.databaseUuid },
    timeout: OUTLOOK_TOKEN_REQUEST_TIMEOUT,
  };
}

/** Default Microsoft endpoint resolver (microsoft_outlook_mixin.py:276-278). */
export function resolveMicrosoftEndpoint(endpoint: string | null | undefined): string {
  return endpoint || OUTLOOK_DEFAULT_ENDPOINT;
}
