// The Odoo 20 auth_totp setup wizard decisions.
// Source: odoo-old/addons/auth_totp/ (pinned 67611077d3ee)
//   wizard/auth_totp_wizard.py:57-74   enable()
//   models/res_users.py:181-205        action_totp_enable_wizard()

import { type TotpNotificationAction, buildTotpEnabledAction } from './actions';
import { trySettingTotp } from './credentials';
import { compressTotpSecret } from './secret';
import { parsePythonInt } from './python-int';

/** UserError message for a non-numeric code (wizard/auth_totp_wizard.py:62). */
export const TOTP_NUMERIC_CODE_MESSAGE = 'The verification code should only contain numbers';

/** UserError message for a code that does not verify (wizard:74). */
export const TOTP_VERIFICATION_FAILED_MESSAGE =
  'Verification failed, please double-check the 6-digit code';

/** UserError message when enabling for another user (res_users.py:184). */
export const TOTP_ENABLE_SELF_ONLY_MESSAGE =
  'Two-factor authentication can only be enabled for yourself';

/** UserError message when 2FA is already on (res_users.py:187). */
export const TOTP_ALREADY_ENABLED_MESSAGE = 'Two-factor authentication already enabled';

/**
 * int(compress(context.get('code', ''))) (wizard/auth_totp_wizard.py:59-62):
 * whitespace is removed and the rest must be a decimal integer; null is the
 * ValueError the wizard turns into a UserError.
 */
export function parseVerificationCode(raw?: string | null): number | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  return parsePythonInt(compressTotpSecret(raw));
}

export type TotpEnableWizardPlan =
  | { readonly kind: 'reject'; readonly message: string }
  | { readonly kind: 'create' };

/**
 * action_totp_enable_wizard guards (models/res_users.py:181-196): only for
 * yourself, only while 2FA is off. On 'create' the caller generates the secret
 * with generateTotpSecret and creates the wizard record.
 */
export function planTotpEnableWizard(input: {
  readonly isSelf: boolean;
  readonly totpEnabled: boolean;
}): TotpEnableWizardPlan {
  if (!input.isSelf) {
    return { kind: 'reject', message: TOTP_ENABLE_SELF_ONLY_MESSAGE };
  }
  if (input.totpEnabled) {
    return { kind: 'reject', message: TOTP_ALREADY_ENABLED_MESSAGE };
  }
  return { kind: 'create' };
}

export interface TotpEnableInput {
  /** self.env.context.get('code', ''). */
  readonly contextCode?: string | null;
  readonly secret: string;
  readonly totpEnabled: boolean;
  readonly isSelf: boolean;
  /** Current timestamp in seconds; defaults to the wall clock. */
  readonly now?: number;
}

export type TotpEnableResult =
  | { readonly kind: 'enabled'; readonly action: TotpNotificationAction }
  | { readonly kind: 'rejected'; readonly message: string };

/**
 * enable() (wizard/auth_totp_wizard.py:57-74): parse the code, then apply
 * _totp_try_setting. A malformed secret still raises TotpError, as Odoo lets
 * binascii.Error escape here.
 */
export function planTotpEnable(input: TotpEnableInput): TotpEnableResult {
  const code = parseVerificationCode(input.contextCode);
  if (code === null) {
    return { kind: 'rejected', message: TOTP_NUMERIC_CODE_MESSAGE };
  }
  const setting = trySettingTotp({
    secret: input.secret,
    code,
    totpEnabled: input.totpEnabled,
    isSelf: input.isSelf,
    now: input.now,
  });
  if (setting.kind === 'set') {
    return { kind: 'enabled', action: buildTotpEnabledAction() };
  }
  return { kind: 'rejected', message: TOTP_VERIFICATION_FAILED_MESSAGE };
}
