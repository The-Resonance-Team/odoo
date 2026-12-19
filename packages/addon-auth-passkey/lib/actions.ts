// Window actions returned by Odoo 20 auth_passkey.
//
// Sources (pinned 67611077d3ee):
// - addons/auth_passkey/models/res_users.py:23-35 (action_create_passkey)
// - addons/auth_passkey/models/auth_passkey_key.py:149-161 (action_rename_passkey)
//
// They are plain dictionaries; translation _() returns the English source in
// the port.

/** Window action shape shared by the passkey actions. */
export interface PasskeyWindowAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly res_model: string;
  readonly view_mode: string;
  readonly target: 'new';
  readonly context?: Readonly<Record<string, unknown>>;
  readonly view_id?: number;
  readonly res_id?: number;
}

/** The action name used by action_create_passkey (res_users.py:26). */
export const CREATE_PASSKEY_ACTION_NAME = 'Create Passkey';

/** The action name used by action_rename_passkey (auth_passkey_key.py:151). */
export const RENAME_PASSKEY_ACTION_NAME = 'Rename Passkey';

/**
 * action_create_passkey (res_users.py:23-35): open the creation wizard with
 * the registration options in the context.
 */
export function buildCreatePasskeyAction(registration: unknown): PasskeyWindowAction {
  return {
    name: CREATE_PASSKEY_ACTION_NAME,
    type: 'ir.actions.act_window',
    res_model: 'auth.passkey.key.create',
    view_mode: 'form',
    target: 'new',
    context: { dialog_size: 'medium', registration },
  };
}

/**
 * action_rename_passkey (auth_passkey_key.py:149-161): open the rename view on
 * one passkey.
 */
export function buildRenamePasskeyAction(input: {
  readonly id: number;
  readonly viewId: number;
}): PasskeyWindowAction {
  return {
    name: RENAME_PASSKEY_ACTION_NAME,
    type: 'ir.actions.act_window',
    res_model: 'auth.passkey.key',
    view_id: input.viewId,
    view_mode: 'form',
    target: 'new',
    res_id: input.id,
    context: { dialog_size: 'medium' },
  };
}
