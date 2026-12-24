// Pure ports of the auth_totp_mail multi-factor policy decisions.
// Source: odoo-old/addons/auth_totp_mail/models/res_users.py (pinned
// 67611077d3ee): _mfa_type :116-126, _mfa_url :128-133, _rpc_api_keys_only
// :135-136; and models/res_config_settings.py: auth_totp_enforce and
// auth_totp_policy fields :9-18, _onchange_auth_totp_enforce :20-25,
// get_values :27-31.

/** The mail 2FA auth method (res_users.py:126). */
export const MFA_TYPE_TOTP_MAIL = 'totp_mail';

/** The second-step login URL for the mail method (res_users.py:133). */
export const TOTP_MAIL_LOGIN_URL = '/web/login/totp';

/** The auth_totp.policy selection (res_config_settings.py:12-18). */
export const AUTH_TOTP_POLICY_SELECTION = [
  ['employee_required', 'Employees only'],
  ['all_required', 'All users'],
] as const;

export type AuthTotpPolicy = (typeof AUTH_TOTP_POLICY_SELECTION)[number][0];

export interface MfaTypeInput {
  /** The super() method's result: null/undefined when no earlier MFA applies. */
  readonly baseMfaType?: string | null;
  /** The auth_totp.policy config parameter. */
  readonly policy?: string | null;
  /** res.users._is_internal(): the user belongs to base.group_user. */
  readonly isInternal?: boolean;
}

/**
 * _mfa_type (:116-126): an earlier method wins; otherwise the policy requires
 * mail TOTP for all users, or for internal users only.
 */
export function computeMfaType(input: MfaTypeInput): string | null {
  if (input.baseMfaType !== null && input.baseMfaType !== undefined) {
    return input.baseMfaType;
  }
  if (
    input.policy === 'all_required' ||
    (input.policy === 'employee_required' && input.isInternal === true)
  ) {
    return MFA_TYPE_TOTP_MAIL;
  }
  return null;
}

export interface MfaUrlInput {
  readonly baseUrl?: string | null;
  readonly mfaType?: string | null;
}

/** _mfa_url (:128-133): an earlier method's URL wins, else the mail login URL. */
export function computeMfaUrl(input: MfaUrlInput): string | null {
  if (input.baseUrl !== null && input.baseUrl !== undefined) {
    return input.baseUrl;
  }
  if (input.mfaType === MFA_TYPE_TOTP_MAIL) {
    return TOTP_MAIL_LOGIN_URL;
  }
  return null;
}

export interface RpcApiKeysOnlyInput {
  readonly baseValue: boolean;
  readonly mfaType?: string | null;
}

/** _rpc_api_keys_only (:135-136): the mail method always forces API keys. */
export function computeRpcApiKeysOnly(input: RpcApiKeysOnlyInput): boolean {
  return input.mfaType === MFA_TYPE_TOTP_MAIL || input.baseValue;
}

/**
 * _onchange_auth_totp_enforce (:20-25): enforcing keeps the policy or defaults
 * to employees only; not enforcing clears it (Odoo False is null).
 */
export function onchangeAuthTotpEnforce(
  enforce: boolean,
  policy: string | null | undefined,
): string | null {
  if (!enforce) {
    return null;
  }
  return policy || 'employee_required';
}

/** get_values (:27-31): the enforce flag is whether a policy is configured. */
export function computeAuthTotpEnforce(policy: string | null | undefined): boolean {
  return Boolean(policy);
}
