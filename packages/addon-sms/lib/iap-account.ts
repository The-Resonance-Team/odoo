// Pure ports of the sms iap.account extension.
// Source: odoo-old/addons/sms/models/iap_account.py (pinned 67611077d3ee):
// - sender_name field          :9
// - action_open_registration_wizard :11-19
// - action_open_sender_name_wizard  :21-29
// - _get_account_info          :31-35
// The window actions are returned as plain dictionaries; opening them is the
// caller's. sender_name storage already exists (`IapAccountSms` sidecar).

export type SmsAccountWizardModel = 'sms.account.phone' | 'sms.account.sender';

export interface SmsAccountWizardAction {
  readonly type: 'ir.actions.act_window';
  readonly target: 'new';
  readonly name: string;
  readonly view_mode: 'form';
  readonly res_model: SmsAccountWizardModel;
  readonly context: { readonly default_account_id: number };
}

function buildWizardAction(
  accountId: number,
  name: string,
  resModel: SmsAccountWizardModel,
): SmsAccountWizardAction {
  return {
    type: 'ir.actions.act_window',
    target: 'new',
    name,
    view_mode: 'form',
    res_model: resModel,
    context: { default_account_id: accountId },
  };
}

/** `action_open_registration_wizard` (iap_account.py:11-19). */
export function buildRegistrationWizardAction(accountId: number): SmsAccountWizardAction {
  return buildWizardAction(accountId, 'Register Account', 'sms.account.phone');
}

/** `action_open_sender_name_wizard` (iap_account.py:21-29). */
export function buildSenderNameWizardAction(accountId: number): SmsAccountWizardAction {
  return buildWizardAction(accountId, 'Choose your sender name', 'sms.account.sender');
}

/**
 * `_get_account_info` (iap_account.py:31-35): for the sms service the server
 * `information` adds `sender_name` (None when absent, as Odoo's .get does)
 * to the info returned by the iap base implementation. The base info is an
 * input because it is computed by addon-iap.
 */
export function extendAccountInfo(
  accountInfo: Readonly<Record<string, unknown>>,
  serviceName: string,
  information: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const res: Record<string, unknown> = { ...accountInfo };
  if (serviceName === 'sms') {
    res.sender_name = information.sender_name ?? null;
  }
  return res;
}
