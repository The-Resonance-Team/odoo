// Pure res.users decisions of Odoo 20 auth_passkey.
//
// Source: addons/auth_passkey/models/res_users.py:11-88 (pinned
// 67611077d3ee). The SQL query params (res_users.py:81-88) are out of scope.

/** The auth method name auth_passkey contributes (res_users.py:20). */
export const AUTH_METHOD_WEBAUTHN = 'webauthn';

/**
 * _get_auth_methods (res_users.py:16-21): 'webauthn' first when the user has a
 * passkey, then the base methods.
 */
export function getAuthMethods(hasPasskey: boolean, baseMethods: readonly string[]): string[] {
  return hasPasskey ? [AUTH_METHOD_WEBAUTHN, ...baseMethods] : [...baseMethods];
}

/**
 * _get_session_token_fields (res_users.py:78-79): the passkey ids join the
 * fields the session token covers, so deleting a passkey invalidates it.
 */
export function addSessionTokenFields(baseFields: ReadonlySet<string>): Set<string> {
  return new Set([...baseFields, 'auth_passkey_key_ids']);
}

/** action_delete_passkey's ownership test (auth_passkey_key.py:132-133). */
export function canDeletePasskey(ownerUserId: number, currentUserId: number): boolean {
  return ownerUserId === currentUserId;
}

export type DeletePasskeyPlan = { readonly kind: 'delete' } | { readonly kind: 'denied' };

/**
 * action_delete_passkey (auth_passkey_key.py:130-147): only the owner may
 * delete a passkey and refresh the session token; the denial is logged.
 */
export function planDeletePasskey(ownerUserId: number, currentUserId: number): DeletePasskeyPlan {
  return canDeletePasskey(ownerUserId, currentUserId) ? { kind: 'delete' } : { kind: 'denied' };
}
