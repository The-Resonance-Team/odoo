// Provider configuration of Odoo 20 auth_oauth.
// Source: odoo-old/addons/auth_oauth/models/auth_oauth.py:6-23
//         odoo-old/addons/auth_oauth/models/ir_config_parameter.py:10-17

export interface OAuthProviderConfig {
  readonly name?: string | null;
  readonly clientId?: string | null;
  readonly authEndpoint?: string | null;
  readonly scope?: string | null;
  readonly validationEndpoint?: string | null;
  readonly dataEndpoint?: string | null;
  readonly enabled?: boolean;
  readonly icon?: string | null;
  readonly cssClass?: string | null;
  readonly body?: string | null;
  readonly sequence?: number;
}

/**
 * Field defaults declared on `auth.oauth.provider`, keyed by the port's
 * camelCase field names (`css_class` is `cssClass`).
 *
 * Odoo: addons/auth_oauth/models/auth_oauth.py:16-23.
 */
export const OAUTH_PROVIDER_DEFAULTS = {
  scope: 'openid profile email',
  icon: 'login',
  cssClass: 'oi oi-fw text-primary',
  sequence: 10,
} as const;

export type OAuthProviderRequiredField = 'name' | 'authEndpoint' | 'validationEndpoint' | 'body';

/**
 * The four `required=True` fields of `auth.oauth.provider`.
 *
 * Odoo: addons/auth_oauth/models/auth_oauth.py:13-22.
 */
export const OAUTH_PROVIDER_REQUIRED_FIELDS: readonly OAuthProviderRequiredField[] = [
  'name',
  'authEndpoint',
  'validationEndpoint',
  'body',
];

/**
 * The required fields whose value is empty, in declaration order. The ORM
 * rejects a falsy value for a `required=True` field, so an empty string counts
 * as missing.
 *
 * Odoo: addons/auth_oauth/models/auth_oauth.py:13-22.
 */
export function missingProviderFields(provider: OAuthProviderConfig): OAuthProviderRequiredField[] {
  return OAUTH_PROVIDER_REQUIRED_FIELDS.filter((field) => !provider[field]);
}

export type NormalizedOAuthProviderConfig = OAuthProviderConfig & {
  readonly scope: string;
  readonly icon: string;
  readonly cssClass: string;
  readonly sequence: number;
};

/**
 * The provider values with the declared defaults applied where a field is
 * unset (`null`/`undefined`), as the ORM does on create. An explicit empty
 * string is kept, matching a stored empty Char.
 *
 * Odoo: addons/auth_oauth/models/auth_oauth.py:16-23.
 */
export function normalizeProviderConfig(
  provider: OAuthProviderConfig,
): NormalizedOAuthProviderConfig {
  return {
    ...provider,
    scope: provider.scope ?? OAUTH_PROVIDER_DEFAULTS.scope,
    icon: provider.icon ?? OAUTH_PROVIDER_DEFAULTS.icon,
    cssClass: provider.cssClass ?? OAUTH_PROVIDER_DEFAULTS.cssClass,
    sequence: provider.sequence ?? OAUTH_PROVIDER_DEFAULTS.sequence,
  };
}

/**
 * The key of `_order = 'sequence, name'`: sequence first, then the name.
 * Odoo sorts in SQL, so the database collation of `name` is the caller's;
 * this key uses JavaScript string comparison.
 *
 * Odoo: addons/auth_oauth/models/auth_oauth.py:11.
 */
export function providerOrderKey(provider: OAuthProviderConfig): readonly [number, string] {
  return [provider.sequence ?? OAUTH_PROVIDER_DEFAULTS.sequence, provider.name ?? ''];
}

export interface ProviderClientIdInitInput {
  readonly force: boolean;
  readonly providerExists: boolean;
  readonly databaseUuid: string;
}

/**
 * `ir.config_parameter.init(force)`: a forced init writes the database UUID as
 * the Odoo.com provider's client id; without the provider there is no write.
 *
 * Odoo: addons/auth_oauth/models/ir_config_parameter.py:10-17.
 */
export function planProviderClientIdInit(
  input: ProviderClientIdInitInput,
): { readonly clientId: string } | null {
  if (!input.force || !input.providerExists) {
    return null;
  }
  return { clientId: input.databaseUuid };
}
