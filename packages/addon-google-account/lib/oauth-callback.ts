// Pure decisions of the GoogleAuth OAuth callback controller.
//
// Source: addons/google_account/controllers/main.py (odoo-old 20.0 at
// 67611077d3ee) :14-62. Request/redirect objects, the token exchange and the
// res.users.settings write stay with the caller.

import { buildUrlWithParams } from './url';

/** The route of oauth2callback (controllers/main.py:14). */
export const OAUTH_CALLBACK_PATH = '/google_account/authentication';

/** The callback field checked at controllers/main.py:48-53. */
export const GOOGLE_SETTINGS_FIELD = 'res_users_settings_id';

export interface OauthState {
  service: string | null;
  urlReturn: string | null;
}

/**
 * Port of the state decoding at controllers/main.py:17-19: the JSON payload
 * defaults to '{}', 's' is the service and 'f' the URL to return to.
 */
export function parseOauthState(stateJson: string | null | undefined): OauthState {
  const parsed: unknown = JSON.parse(stateJson ?? '{}');
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    // Python would fail on state.get for a non-dict JSON value.
    throw new TypeError('OAuth state must be a JSON object');
  }
  const state = parsed as Record<string, unknown>;
  return {
    service: (state.s as string | undefined) ?? null,
    urlReturn: (state.f as string | undefined) ?? null,
  };
}

/**
 * Port of the BadRequest guard at controllers/main.py:20-21: a missing
 * service is rejected, and a code callback is rejected without a return URL.
 */
export function isOauthCallbackRejected(
  state: OauthState,
  query: { code?: string | null; error?: string | null },
): boolean {
  return !state.service || Boolean(query.code && !state.urlReturn);
}

/**
 * Port of the redirect_uri computation at controllers/main.py:42-46:
 * url_root without surrounding slashes, falling back to the user's base URL.
 */
export function buildOauthRedirectUri(urlRoot: string, fallbackBaseUrl: string): string {
  const baseUrl = urlRoot.replace(/^\/+|\/+$/g, '') || fallbackBaseUrl;
  return `${baseUrl}${OAUTH_CALLBACK_PATH}`;
}

/** Port of the success redirect at controllers/main.py:54. */
export function buildOauthSuccessUrl(urlReturn: string): string {
  return buildUrlWithParams(urlReturn, { auth_success: 'True' });
}

/** Port of the error redirect at controllers/main.py:55-56. */
export function buildOauthErrorUrl(urlReturn: string, error: string): string {
  return buildUrlWithParams(urlReturn, { error });
}

/** Port of the unknown-error redirect at controllers/main.py:57-58. */
export function buildOauthUnknownErrorUrl(urlReturn: string): string {
  return buildUrlWithParams(urlReturn, { error: 'Unknown_error' });
}

export type TokenStoragePlan = { kind: 'store'; field: string } | { kind: 'warn'; message: string };

/**
 * Port of the callback-field check at controllers/main.py:48-53: store the
 * tokens when the user has res_users_settings_id, otherwise the caller raises
 * the Warning with this message.
 */
export function planTokenStorage(
  service: string,
  availableFields: Iterable<string>,
): TokenStoragePlan {
  const fields = new Set(availableFields);
  if (fields.has(GOOGLE_SETTINGS_FIELD)) {
    return { kind: 'store', field: GOOGLE_SETTINGS_FIELD };
  }
  return { kind: 'warn', message: `No callback field for service <${service}>` };
}
