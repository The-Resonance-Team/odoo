// Settings helpers of Odoo 20 auth_oauth.
// Source: odoo-old/addons/auth_oauth/models/res_config_settings.py:10-36

/**
 * `get_uri`: the OAuth signin URL built from `web.base.url`.
 *
 * Odoo: addons/auth_oauth/models/res_config_settings.py:10-12.
 */
export function oauthSigninUri(baseUrl: string): string {
  return `${baseUrl}/auth_oauth/signin`;
}

export interface GoogleOAuthProvider {
  readonly enabled?: boolean;
  readonly clientId?: string | null;
}

export interface OAuthGoogleSettingsValues {
  readonly auth_oauth_google_enabled?: boolean;
  readonly auth_oauth_google_client_id?: string | null;
  readonly server_uri_google?: string;
}

/**
 * `get_values`: no Google provider contributes nothing; otherwise the three
 * settings fields mirror the provider and the signin URI.
 *
 * Odoo: addons/auth_oauth/models/res_config_settings.py:18-27.
 */
export function oauthGoogleSettingsValues(
  provider: GoogleOAuthProvider | null,
  baseUrl: string,
): OAuthGoogleSettingsValues {
  if (!provider) {
    return {};
  }
  return {
    auth_oauth_google_enabled: Boolean(provider.enabled),
    auth_oauth_google_client_id: provider.clientId ?? null,
    server_uri_google: oauthSigninUri(baseUrl),
  };
}

export interface OAuthGoogleSettingsWrite {
  readonly enabled: boolean;
  readonly client_id: string | null;
}

/**
 * `set_values`: the write payload for the Google provider, or nothing when
 * the provider is absent.
 *
 * Odoo: addons/auth_oauth/models/res_config_settings.py:29-36.
 */
export function planOAuthGoogleSettingsWrite(
  providerExists: boolean,
  settings: { readonly enabled?: boolean; readonly clientId?: string | null },
): OAuthGoogleSettingsWrite | null {
  if (!providerExists) {
    return null;
  }
  return {
    enabled: Boolean(settings.enabled),
    client_id: settings.clientId ?? null,
  };
}
