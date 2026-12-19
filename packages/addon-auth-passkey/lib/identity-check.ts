// res.users.identitycheck extension of Odoo 20 auth_passkey.
//
// Source: addons/auth_passkey/models/res_users_identitycheck.py:5-41 (pinned
// 67611077d3ee). The wizard record, its fields and the check_identity
// decorator are the caller's.

import { PasskeyError } from './errors';

/** The selection value added for passkeys (res_users_identitycheck.py:8). */
export const IDENTITY_CHECK_PASSKEY_METHOD = 'webauthn';

/** The UserError message for a failed passkey identity check (res_users_identitycheck.py:26). */
export const INCORRECT_PASSKEY_MESSAGE =
  'Incorrect Passkey. Please provide a valid passkey or use a different authentication method.';

/** The action name of action_use_password (res_users_identitycheck.py:38). */
export const SECURITY_CONTROL_ACTION_NAME = 'Security Control';

/**
 * _get_default_auth_method (res_users_identitycheck.py:10-15): a user with a
 * passkey defaults to it, otherwise the base default wins.
 */
export function defaultAuthMethod(hasPasskey: boolean, baseDefault: string): string {
  return hasPasskey ? IDENTITY_CHECK_PASSKEY_METHOD : baseDefault;
}

/** The credential dict _check_identity builds from the context password (res_users_identitycheck.py:19-23). */
export function buildPasskeyIdentityCredential(password: unknown): {
  webauthn_response: unknown;
  type: 'webauthn';
} {
  return { webauthn_response: password, type: 'webauthn' };
}

/**
 * _check_identity (res_users_identitycheck.py:17-28): with the webauthn auth
 * method, check the credential built from the context password and turn any
 * raised PasskeyError (Odoo's AccessDenied) into the UserError message.
 * Returns 'delegate' for every other auth method so the caller runs super().
 */
export function checkPasskeyIdentity(input: {
  readonly authMethod: string;
  readonly password: unknown;
  readonly checkCredentials: (
    credential: ReturnType<typeof buildPasskeyIdentityCredential>,
  ) => void;
}): 'checked' | 'delegate' {
  if (input.authMethod !== IDENTITY_CHECK_PASSKEY_METHOD) {
    return 'delegate';
  }
  try {
    input.checkCredentials(buildPasskeyIdentityCredential(input.password));
  } catch (error) {
    if (error instanceof PasskeyError) {
      throw new PasskeyError('incorrect-passkey', INCORRECT_PASSKEY_MESSAGE);
    }
    throw error;
  }
  return 'checked';
}

/** The action dict action_use_password returns (res_users_identitycheck.py:34-41). */
export interface UsePasswordAction {
  readonly type: 'ir.actions.act_window';
  readonly res_model: string;
  readonly res_id: number;
  readonly name: string;
  readonly target: 'new';
  readonly views: readonly (readonly [false, 'form'])[];
}

export interface UsePasswordPlan {
  readonly authMethod: 'password';
  readonly password: '';
  readonly action: UsePasswordAction;
}

/**
 * action_use_password (res_users_identitycheck.py:30-41): switch the wizard to
 * password authentication, clear the password and reopen the identity check
 * form on the same record.
 */
export function planUsePasswordAction(id: number): UsePasswordPlan {
  return {
    authMethod: 'password',
    password: '',
    action: {
      type: 'ir.actions.act_window',
      res_model: 'res.users.identitycheck',
      res_id: id,
      name: SECURITY_CONTROL_ACTION_NAME,
      target: 'new',
      views: [[false, 'form']],
    },
  };
}
