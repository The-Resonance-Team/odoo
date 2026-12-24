// Pure ports of Odoo 20 microsoft_account/models/microsoft_service.py
// (pinned odoo-old 67611077d3ee). HTTP calls, ir.config_parameter reads,
// logging, cursors and commits stay with the caller.

import { urlEncode } from './microsoft-url';

/** `TIMEOUT` (:15): seconds passed to requests. */
export const MICROSOFT_REQUEST_TIMEOUT_SECONDS = 20;

/** `DEFAULT_MICROSOFT_AUTH_ENDPOINT` (:17). */
export const DEFAULT_MICROSOFT_AUTH_ENDPOINT =
  'https://login.microsoftonline.com/common/oauth2/v2.0/authorize';
/** `DEFAULT_MICROSOFT_TOKEN_ENDPOINT` (:18). */
export const DEFAULT_MICROSOFT_TOKEN_ENDPOINT =
  'https://login.microsoftonline.com/common/oauth2/v2.0/token';
/** `DEFAULT_MICROSOFT_GRAPH_ENDPOINT` (:19). */
export const DEFAULT_MICROSOFT_GRAPH_ENDPOINT = 'https://graph.microsoft.com';

/** `RESOURCE_NOT_FOUND_STATUSES` (:21). */
export const RESOURCE_NOT_FOUND_STATUSES = [204, 404] as const;

/** `_get_calendar_scope` (:48-49). */
export const CALENDAR_SCOPE = 'offline_access openid profile email User.Read Calendars.ReadWrite';

/** The message `_get_microsoft_tokens` raises on an HTTP error (:132). */
export const MICROSOFT_TOKEN_EXCHANGE_ERROR_MESSAGE =
  'Something went wrong during your token generation. Maybe your Authorization Code is invalid';

/** `_get_microsoft_client_id` (:43-46): the ir.config_parameter key. */
export function computeMicrosoftClientIdKey(service: string): string {
  return `microsoft_${service}_client_id`;
}

/** `_get_microsoft_client_secret` (:24-36): the ir.config_parameter key. */
export function computeMicrosoftClientSecretKey(service: string): string {
  return `microsoft_${service}_client_secret`;
}

/** `_get_auth_endpoint` (:51-53): an empty parameter falls back to the default. */
export function resolveAuthEndpoint(configValue: string | null | undefined): string {
  return configValue || DEFAULT_MICROSOFT_AUTH_ENDPOINT;
}

/** `_get_token_endpoint` (:55-57): an empty parameter falls back to the default. */
export function resolveTokenEndpoint(configValue: string | null | undefined): string {
  return configValue || DEFAULT_MICROSOFT_TOKEN_ENDPOINT;
}

/** The OAuth `state` Odoo puts in the authorize URI (:90-95). */
export interface MicrosoftAuthorizeState {
  /** `d`: the database name. */
  readonly d: string;
  /** `s`: the Microsoft service name. */
  readonly s: string;
  /** `f`: the URL to return to. */
  readonly f: string;
  /** `u`: the database UUID. */
  readonly u: string;
}

export function computeAuthorizeState(input: {
  readonly databaseName: string;
  readonly service: string;
  readonly fromUrl: string;
  readonly databaseUuid: string;
}): MicrosoftAuthorizeState {
  return {
    d: input.databaseName,
    s: input.service,
    f: input.fromUrl,
    u: input.databaseUuid,
  };
}

/**
 * `json.dumps(state)` (:100). The value is opaque to Microsoft and read back
 * with json.loads; this port emits compact separators where Python adds a
 * space after `,` and `:`.
 */
export function encodeAuthorizeState(state: MicrosoftAuthorizeState): string {
  return JSON.stringify(state);
}

/** The query mapping of `_get_authorize_uri` (:97-105). */
export function computeAuthorizeParams(input: {
  readonly clientId: string;
  readonly state: MicrosoftAuthorizeState;
  readonly scope: string;
  readonly redirectUri: string;
  readonly prompt: string;
}): Record<string, string> {
  return {
    response_type: 'code',
    client_id: input.clientId,
    state: encodeAuthorizeState(input.state),
    scope: input.scope,
    redirect_uri: input.redirectUri,
    access_type: 'offline',
    prompt: input.prompt,
  };
}

/** `"%s?%s" % (auth_endpoint, url_encode(params))` (:106). */
export function buildAuthorizeUri(
  authEndpoint: string,
  params: Readonly<Record<string, string>>,
): string {
  return `${authEndpoint}?${urlEncode(params)}`;
}

/** A form request: the headers and form data Odoo sends. */
export interface MicrosoftFormRequest {
  readonly headers: Readonly<Record<string, string>>;
  readonly data: Readonly<Record<string, string>>;
}

/** The request of `_refresh_microsoft_token` (:68-74). */
export function computeRefreshTokenRequest(input: {
  readonly refreshToken: string;
  readonly clientId: string;
  readonly clientSecret: string;
}): MicrosoftFormRequest {
  return {
    headers: { 'Content-type': 'application/x-www-form-urlencoded' },
    data: {
      client_id: input.clientId,
      client_secret: input.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: input.refreshToken,
    },
  };
}

/** The request of `_get_microsoft_tokens` (:116-124). */
export function computeTokenExchangeRequest(input: {
  readonly authorizeCode: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly redirectUri: string;
  readonly scope?: string;
}): MicrosoftFormRequest {
  return {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    data: {
      code: input.authorizeCode,
      client_id: input.clientId,
      client_secret: input.clientSecret,
      grant_type: 'authorization_code',
      scope: input.scope ?? CALENDAR_SCOPE,
      redirect_uri: input.redirectUri,
    },
  };
}

/** The fields a Microsoft token response may carry. */
export interface MicrosoftTokenPayload {
  readonly access_token?: string;
  readonly expires_in?: number;
  readonly refresh_token?: string;
}

export interface MicrosoftRefreshTokenResult {
  readonly accessToken: string | undefined;
  readonly expiresIn: number | undefined;
  readonly refreshToken: string | undefined;
}

/** `response.get(...)` for the refresh answer (:82-83): missing fields are undefined. */
export function parseRefreshTokenResponse(
  payload: MicrosoftTokenPayload,
): MicrosoftRefreshTokenResult {
  return {
    accessToken: payload.access_token,
    expiresIn: payload.expires_in,
    refreshToken: payload.refresh_token,
  };
}

export interface MicrosoftTokenExchangeResult {
  readonly accessToken: string | undefined;
  readonly refreshToken: string | undefined;
  readonly ttl: number | undefined;
}

/** `response.get(...)` for the token exchange (:127-130). */
export function parseTokenExchangeResponse(
  payload: MicrosoftTokenPayload,
): MicrosoftTokenExchangeResult {
  return {
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    ttl: payload.expires_in,
  };
}

/** How `_do_request` sends the parameters for a method (:157-162). */
export type MicrosoftRequestMethod = 'query' | 'body';

/**
 * GET/DELETE send parameters in the query string; POST/PATCH/PUT send them as
 * the body. Any other method raises Odoo's exception.
 */
export function classifyMicrosoftRequestMethod(method: string): MicrosoftRequestMethod {
  const upper = method.toUpperCase();
  if (upper === 'GET' || upper === 'DELETE') return 'query';
  if (upper === 'POST' || upper === 'PATCH' || upper === 'PUT') return 'body';
  throw new Error(`Method not supported [${method}] not in [GET, POST, PUT, PATCH or DELETE]!`);
}

/**
 * The host assertion at :149-151: only the Microsoft token and Graph hosts
 * are reachable. The caller raises when this is false.
 */
export function isAllowedMicrosoftRequestUrl(preuri: string, uri: string): boolean {
  try {
    const host = new URL(`${preuri}${uri}`).host;
    return (
      host === new URL(DEFAULT_MICROSOFT_TOKEN_ENDPOINT).host ||
      host === new URL(DEFAULT_MICROSOFT_GRAPH_ENDPOINT).host
    );
  } catch {
    return false;
  }
}

export function isResourceNotFoundStatus(status: number): boolean {
  return (RESOURCE_NOT_FOUND_STATUSES as readonly number[]).includes(status);
}

function isPythonTruthy(value: unknown): boolean {
  if (value === null || value === undefined || value === false || value === 0 || value === '') {
    return false;
  }
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return true;
}

/**
 * `res.content and res.json() or {}` (:166-170): a resource-not-found status
 * or an empty body gives `{}`, and a parsed JSON value that is falsy in
 * Python also gives `{}`.
 */
export function computeMicrosoftResponsePayload(
  status: number,
  bodyText: string,
): Record<string, unknown> {
  if (isResourceNotFoundStatus(status) || !bodyText) return {};
  const parsed: unknown = JSON.parse(bodyText);
  return isPythonTruthy(parsed) ? (parsed as Record<string, unknown>) : {};
}
