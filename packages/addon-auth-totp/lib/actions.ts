// The notification actions returned by the Odoo 20 auth_totp wizards.
// Source: odoo-old/addons/auth_totp/ (pinned 67611077d3ee)
//   models/res_users.py:171-179        disable notification
//   wizard/auth_totp_wizard.py:65-73   enable notification

/** The action dict both methods return: a client notification, then close. */
export interface TotpNotificationAction {
  readonly type: 'ir.actions.client';
  readonly tag: 'display_notification';
  readonly params: {
    readonly type: 'success' | 'warning';
    readonly message: string;
    readonly next: { readonly type: 'ir.actions.act_window_close' };
  };
}

/** Wizard success message (wizard/auth_totp_wizard.py:70). */
export const TOTP_ENABLED_MESSAGE = '2-Factor authentication is now enabled.';

/** Message of the disable notification (models/res_users.py:176). */
export function formatTotpDisabledMessage(names: readonly string[]): string {
  return `Two-factor authentication disabled for the following user(s): ${names.join(', ')}`;
}

/** action_totp_disable notification (models/res_users.py:171-179). */
export function buildTotpDisabledAction(names: readonly string[]): TotpNotificationAction {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'warning',
      message: formatTotpDisabledMessage(names),
      next: { type: 'ir.actions.act_window_close' },
    },
  };
}

/** The enable() success action (wizard/auth_totp_wizard.py:65-73). */
export function buildTotpEnabledAction(): TotpNotificationAction {
  return {
    type: 'ir.actions.client',
    tag: 'display_notification',
    params: {
      type: 'success',
      message: TOTP_ENABLED_MESSAGE,
      next: { type: 'ir.actions.act_window_close' },
    },
  };
}
