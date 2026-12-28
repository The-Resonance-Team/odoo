// ir.mail_server Outlook onchange and constraint decisions.
// Source: odoo-old/addons/microsoft_outlook/models/ir_mail_server.py:19-97.

import {
  OUTLOOK_PERSONAL_LIMIT_MINUTES_DEFAULT,
  OUTLOOK_SMTP_HOST,
  OUTLOOK_SMTP_PORT,
} from './constants';

/** _compute_smtp_authentication_info Outlook text (ir_mail_server.py:21-25). */
export const OUTLOOK_SMTP_AUTHENTICATION_INFO =
  'Connect your Outlook account with the OAuth Authentication process.  \n' +
  'By default, only a user with a matching email address will be able to use this server. ' +
  'To extend its use, you should set a "mail.default.from" system parameter.';

/** _compute_smtp_authentication_info (ir_mail_server.py:19-26): Outlook gets its text, others the base text. */
export function computeSmtpAuthenticationInfo(authentication: string, baseInfo: string): string {
  return authentication === 'outlook' ? OUTLOOK_SMTP_AUTHENTICATION_INFO : baseInfo;
}

/** _onchange_encryption (ir_mail_server.py:52-57): the base onchange is skipped for Outlook. */
export function shouldRunEncryptionOnchange(authentication: string): boolean {
  return authentication !== 'outlook';
}

export type SmtpAuthenticationOnchange =
  | {
      readonly kind: 'outlook';
      readonly smtpHost: string;
      readonly smtpEncryption: 'starttls_strict';
      readonly smtpPort: number;
    }
  | {
      readonly kind: 'reset-tokens';
      readonly microsoftOutlookRefreshToken: false;
      readonly microsoftOutlookAccessToken: false;
      readonly microsoftOutlookAccessTokenExpiration: false;
    };

/**
 * _onchange_smtp_authentication_outlook (ir_mail_server.py:59-69): Outlook
 * forces the Outlook SMTP host, strict STARTTLS and port 587; any other type
 * clears the stored Outlook tokens.
 */
export function computeSmtpAuthenticationOnchange(
  authentication: string,
): SmtpAuthenticationOnchange {
  if (authentication === 'outlook') {
    return {
      kind: 'outlook',
      smtpHost: OUTLOOK_SMTP_HOST,
      smtpEncryption: 'starttls_strict',
      smtpPort: OUTLOOK_SMTP_PORT,
    };
  }
  return {
    kind: 'reset-tokens',
    microsoftOutlookRefreshToken: false,
    microsoftOutlookAccessToken: false,
    microsoftOutlookAccessTokenExpiration: false,
  };
}

export type FromFilterOnchange =
  | { readonly kind: 'set'; readonly fromFilter: string | null }
  | { readonly kind: 'none' };

/**
 * _on_change_smtp_user_outlook (ir_mail_server.py:70-74): an Outlook server's
 * from_filter follows smtp_user; other servers are untouched.
 */
export function computeFromFilterOnchange(
  authentication: string,
  smtpUser: string | null,
): FromFilterOnchange {
  return authentication === 'outlook' ? { kind: 'set', fromFilter: smtpUser } : { kind: 'none' };
}

export interface OutlookMailServerInput {
  readonly name: string;
  readonly smtpPass: string | null;
  readonly smtpEncryption: string | null;
  readonly smtpUser: string | null;
}

export type OutlookValidation =
  | { readonly valid: true }
  | { readonly valid: false; readonly message: string };

/**
 * _check_use_microsoft_outlook_service (ir_mail_server.py:28-50): an Outlook
 * server needs an empty password, STARTTLS (or starttls_strict) and a
 * username, checked in that order. Odoo raises UserError on the first failure;
 * the port returns its message.
 */
export function validateOutlookMailServer(input: OutlookMailServerInput): OutlookValidation {
  if (input.smtpPass) {
    return {
      valid: false,
      message:
        `Please leave the password field empty for Outlook mail server “${input.name}”. ` +
        'The OAuth process does not require it',
    };
  }
  if (input.smtpEncryption !== 'starttls' && input.smtpEncryption !== 'starttls_strict') {
    return {
      valid: false,
      message:
        `Incorrect Connection Security for Outlook mail server “${input.name}”. ` +
        'Please set it to "TLS (STARTTLS)".',
    };
  }
  if (!input.smtpUser) {
    return {
      valid: false,
      message:
        'Please fill the "Username" field with your Outlook/Office365 username (your email address). ' +
        'This should be the same account as the one used for the Outlook OAuthentication Token.',
    };
  }
  return { valid: true };
}

/** _smtp_login__ branch (ir_mail_server.py:75-83): XOAUTH2 only for one Outlook server. */
export function usesOutlookSmtpLogin(serverCount: number, authentication: string): boolean {
  return serverCount === 1 && authentication === 'outlook';
}

/**
 * _get_personal_mail_servers_limit (ir_mail_server.py:85-97): Outlook uses a
 * lower per-minute limit (default 10) to avoid spam flags; a falsy config
 * value falls back to the default.
 */
export function getPersonalMailServerLimit(
  authentication: string,
  outlookLimitMinutes: number | null | undefined,
): number | null {
  if (authentication !== 'outlook') return null;
  return outlookLimitMinutes || OUTLOOK_PERSONAL_LIMIT_MINUTES_DEFAULT;
}
