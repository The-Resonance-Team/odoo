// Token-response parsing for google.service.
//
// Source: addons/google_account/models/google_service.py (odoo-old 20.0 at
// 67611077d3ee) :71-105. The token HTTP exchange is out of scope; the caller
// supplies the parsed JSON response.

export interface GoogleTokenResult {
  accessToken: string | null;
  refreshToken: string | null;
  expiresIn: string | number | null;
}

export interface GoogleRefreshTokenResult {
  accessToken: string | null;
  expiresIn: string | number | null;
}

/**
 * Port of the return of _get_google_tokens (models/google_service.py:88):
 * access_token, refresh_token and expires_in, each None when absent.
 */
export function parseTokenResponse(
  response: Record<string, unknown> | null | undefined,
): GoogleTokenResult {
  return {
    accessToken: (response?.access_token as string | undefined) ?? null,
    refreshToken: (response?.refresh_token as string | undefined) ?? null,
    expiresIn: (response?.expires_in as string | number | undefined) ?? null,
  };
}

/**
 * Port of the return of _refresh_google_token (models/google_service.py:105):
 * access_token and expires_in, each None when absent.
 */
export function parseRefreshTokenResponse(
  response: Record<string, unknown> | null | undefined,
): GoogleRefreshTokenResult {
  return {
    accessToken: (response?.access_token as string | undefined) ?? null,
    expiresIn: (response?.expires_in as string | number | undefined) ?? null,
  };
}

/**
 * The error text of _get_google_tokens (models/google_service.py:89-92); the
 * caller translates it and raises Odoo's config warning.
 */
export const TOKEN_GENERATION_ERROR_MESSAGE =
  'Something went wrong during your token generation. Maybe your Authorization Code is invalid or already expired';
