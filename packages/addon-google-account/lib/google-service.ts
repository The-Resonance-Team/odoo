// google.service pure behavior: the ir.config_parameter keys, the client
// id/secret readers and the Google authorize URI.
//
// Source: addons/google_account/models/google_service.py (odoo-old 20.0 at
// 67611077d3ee). The config-parameter store is caller-supplied; this package
// never reads the database.

import { urlEncode } from './url';

/** Constants at models/google_service.py:15-19. */
export const GOOGLE_REQUEST_TIMEOUT = 20;
export const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/auth';
export const GOOGLE_TOKEN_ENDPOINT = 'https://accounts.google.com/o/oauth2/token';
export const GOOGLE_API_BASE_URL = 'https://www.googleapis.com';

export type GoogleConfigKind = 'id' | 'secret';

/**
 * The parameter read by _get_client_id / _get_client_secret
 * (models/google_service.py:22-44): 'google_<service>_client_id' or
 * 'google_<service>_client_secret'.
 */
export function googleConfigKey(service: string, kind: GoogleConfigKind): string {
  return `google_${service}_client_${kind}`;
}

/**
 * Port of _get_client_id (models/google_service.py:41-44). `config` stands in
 * for ir.config_parameter.sudo().get_str.
 */
export function getClientId(config: (key: string) => string, service: string): string {
  return config(googleConfigKey(service, 'id'));
}

/**
 * Port of _get_client_secret (models/google_service.py:22-34). The value is a
 * secret: keep it out of logs and only pass it straight to a request.
 */
export function getClientSecret(config: (key: string) => string, service: string): string {
  return config(googleConfigKey(service, 'secret'));
}

export interface AuthorizeUriParams {
  clientId: string;
  scope: string;
  redirectUri: string;
  state?: string | null;
  approvalPrompt?: string | null;
  accessType?: string | null;
}

/**
 * Port of _get_authorize_uri (models/google_service.py:46-69): the query
 * keeps Odoo's insertion order (response_type, client_id, scope,
 * redirect_uri, then the optional state, approval_prompt and access_type),
 * and falsy optional values are omitted like Python's truthiness checks.
 */
export function buildAuthorizeUri(params: AuthorizeUriParams): string {
  const query: Record<string, string> = {
    response_type: 'code',
    client_id: params.clientId,
    scope: params.scope,
    redirect_uri: params.redirectUri,
  };
  if (params.state) query.state = params.state;
  if (params.approvalPrompt) query.approval_prompt = params.approvalPrompt;
  if (params.accessType) query.access_type = params.accessType;
  return `${GOOGLE_AUTH_ENDPOINT}?${urlEncode(query)}`;
}
