// Pure ports of the auth_totp_mail invitation action.
// Source: odoo-old/addons/auth_totp_mail/models/res_users.py (pinned
// 67611077d3ee): action_open_my_account_settings :80-88,
// get_totp_invite_url :90-91 and action_totp_invite :93-114.
// Resolving the template/view xmlids and sending the mail stay with the caller.

/** get_totp_invite_url (:90-91): the action the invitation mail links to. */
export const TOTP_INVITE_URL =
  '/odoo/action-auth_totp_mail.action_activate_two_factor_authentication';

export interface InvitableUser {
  readonly id: number;
  readonly name: string;
  readonly totpSecret?: string | null;
}

/**
 * action_totp_invite (:95): only users without a TOTP secret are invited,
 * after sudo() and in recordset order.
 */
export function selectUsersToInvite<T extends InvitableUser>(users: readonly T[]): T[] {
  return users.filter((user) => !user.totpSecret);
}

export interface InviteEmailValues {
  readonly email_from: string;
  readonly author_id: number;
}

/** action_totp_invite (:97-100): the mail values taken from the acting user. */
export function buildInviteEmailValues(emailFrom: string, authorId: number): InviteEmailValues {
  return { email_from: emailFrom, author_id: authorId };
}

export interface DisplayNotificationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'info';
    readonly sticky: false;
    readonly message: string;
  };
}

/**
 * action_totp_invite (:104-114): the confirmation toaster, with the invited
 * names joined by ', ' (an empty selection gives an empty list).
 */
export function buildInviteNotification(names: readonly string[]): DisplayNotificationAction {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'info',
      sticky: false,
      message: `Invitation to use two-factor authentication sent for the following user(s): ${names.join(', ')}`,
    },
  };
}

export interface AccountSettingsAction {
  readonly name: string;
  readonly type: 'ir.actions.act_window';
  readonly res_model: 'res.users';
  readonly views: [[number, 'form']];
  readonly res_id: number;
}

/**
 * action_open_my_account_settings (:80-88): the form action on the user's
 * security settings; the view id is resolved by the caller.
 */
export function buildAccountSettingsAction(viewId: number, resId: number): AccountSettingsAction {
  return {
    name: 'Security',
    type: 'ir.actions.act_window',
    res_model: 'res.users',
    views: [[viewId, 'form']],
    res_id: resId,
  };
}
