// Provider login link of Odoo 20 auth_oauth.
// Source: odoo-old/addons/auth_oauth/controllers/main.py:30-47

import type { OAuthState } from './state';
import { serializeOAuthState } from './state';
import { urlEncode } from './url';

export interface AuthLinkProvider {
  readonly clientId: string;
  readonly authEndpoint: string;
  readonly scope: string;
}

export interface AuthLinkOptions {
  readonly urlRoot: string;
  readonly state: OAuthState;
}

/**
 * `list_providers` link construction: the callback is
 * `<url_root>auth_oauth/signin`; the query is, in order, `response_type=token`,
 * `client_id`, `redirect_uri`, `scope` and the serialized state; the link is
 * the provider endpoint plus `?` plus that query.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:30-47.
 */
export function buildProviderAuthLink(
  provider: AuthLinkProvider,
  options: AuthLinkOptions,
): string {
  const returnUrl = `${options.urlRoot}auth_oauth/signin`;
  const params: Record<string, string> = {
    response_type: 'token',
    client_id: provider.clientId,
    redirect_uri: returnUrl,
    scope: provider.scope,
    state: serializeOAuthState(options.state),
  };
  return `${provider.authEndpoint}?${urlEncode(params)}`;
}

/**
 * The `[('enabled', '=', True)]` filter `list_providers` searches for.
 *
 * Odoo: addons/auth_oauth/controllers/main.py:30-34.
 */
export function enabledProviders<T extends { readonly enabled?: boolean }>(
  providers: readonly T[],
): T[] {
  return providers.filter((provider) => Boolean(provider.enabled));
}
