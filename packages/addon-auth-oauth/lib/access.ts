// Access decisions around the stored OAuth token.
// Source: odoo-old/addons/auth_oauth/models/res_users.py
//   _compute_has_oauth_access_token :32-39
//   remove_oauth_access_token       :41-45
//   _get_session_token_fields       :173-174

export interface HasOAuthAccessTokenInput {
  readonly isSuperuser: boolean;
  readonly hasErpManagerGroup: boolean;
  readonly isCurrentUser: boolean;
  readonly accessToken?: string | null;
}

/**
 * `_compute_has_oauth_access_token`: without superuser mode or the ERP
 * manager group every record but the current user is false, and a visible
 * record is true only when it has a token.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:32-39.
 */
export function computeHasOAuthAccessToken(input: HasOAuthAccessTokenInput): boolean {
  const privileged = input.isSuperuser || input.hasErpManagerGroup;
  if (!privileged && !input.isCurrentUser) {
    return false;
  }
  return Boolean(input.accessToken);
}

/** English source of the translated AccessError message. */
export const REMOVE_OAUTH_ACCESS_TOKEN_ERROR =
  'You do not have permissions to remove the access token';

/**
 * `remove_oauth_access_token` guard: the ERP manager group or the user
 * itself. Odoo raises AccessError otherwise; this port returns the decision.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:41-45.
 */
export function canRemoveOAuthAccessToken(input: {
  readonly hasErpManagerGroup: boolean;
  readonly isSelf: boolean;
}): boolean {
  return input.hasErpManagerGroup || input.isSelf;
}

/**
 * `_get_session_token_fields`: the parent's token fields plus the stored
 * OAuth access token.
 *
 * Odoo: addons/auth_oauth/models/res_users.py:173-174.
 */
export function sessionTokenFields(baseFields: Iterable<string>): Set<string> {
  return new Set([...baseFields, 'oauth_access_token']);
}
