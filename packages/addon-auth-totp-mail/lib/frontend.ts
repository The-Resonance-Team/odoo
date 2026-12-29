// Pure ports of the auth_totp_mail webclient service patch.
// Source: odoo-old/addons/auth_totp_mail/static/src/services/check_identity/
// check_identity.js (pinned 67611077d3ee). Patching the CheckIdentityForm
// prototype, calling super and the rpc itself stay with the caller.

import { MFA_TYPE_TOTP_MAIL } from './mfa';

export interface AuthMethodTemplates {
  readonly form: string;
  readonly linkString: string;
}

/**
 * setup (:6-15): the templates the check-identity form registers for the
 * mail method, merged next to the existing auth methods.
 */
export function totpMailAuthMethodTemplates(): AuthMethodTemplates {
  return {
    form: 'auth_totp_mail.CheckIdentityFormTOTPMail',
    linkString: 'auth_totp_mail.CheckIdentityLinkStringTOTPMail',
  };
}

/** onChangeAuthMethod (:16-18): selecting the mail method requests a code. */
export function shouldRequestTotpMailCode(authMethod: string | null | undefined): boolean {
  return authMethod === MFA_TYPE_TOTP_MAIL;
}

export interface RpcErrorLike {
  readonly data?: { readonly message?: string } | null;
}

/**
 * onChangeAuthMethod (:19-27): the error shown when the code request fails:
 * the server message when the error carries data, else the client fallback.
 * Returns undefined when data exists without a message, as the source assigns
 * `error.data.message` unchecked.
 */
export function totpMailSendErrorMessage(
  error: RpcErrorLike | null | undefined,
): string | undefined {
  if (error?.data) {
    return error.data.message;
  }
  return 'The code could not be sent by email';
}
