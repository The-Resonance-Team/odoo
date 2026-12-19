// ir.mail_server Gmail onchange and constraint decisions.
// Source: odoo-old/addons/google_gmail/models/ir_mail_server.py:20-78.

import { GMAIL_SMTP_HOST, GMAIL_SMTP_PORT } from './constants';

/** _compute_smtp_authentication_info Gmail text (ir_mail_server.py:22-25). */
export const GMAIL_SMTP_AUTHENTICATION_INFO =
  'Connect your Gmail account with the OAuth Authentication process.  \n' +
  'By default, only a user with a matching email address will be able to use this server. ' +
  'To extend its use, you should set a "mail.default.from" system parameter.';

/** _compute_smtp_authentication_info (ir_mail_server.py:20-26): Gmail gets its text, others the base text. */
export function computeSmtpAuthenticationInfo(authentication: string, baseInfo: string): string {
  return authentication === 'gmail' ? GMAIL_SMTP_AUTHENTICATION_INFO : baseInfo;
}

/** _onchange_encryption (ir_mail_server.py:28-33): the base onchange is skipped for Gmail. */
export function shouldRunEncryptionOnchange(authentication: string): boolean {
  return authentication !== 'gmail';
}

export type SmtpAuthenticationOnchange =
  | {
      readonly kind: 'gmail';
      readonly smtpHost: string;
      readonly smtpEncryption: 'starttls_strict';
      readonly smtpPort: number;
    }
  | {
      readonly kind: 'reset-tokens';
      readonly googleGmailRefreshToken: false;
      readonly googleGmailAccessToken: false;
      readonly googleGmailAccessTokenExpiration: false;
    };

/**
 * _onchange_smtp_authentication_gmail (ir_mail_server.py:35-44): Gmail forces
 * the Google SMTP host, strict STARTTLS and port 587; any other type clears the
 * stored Gmail tokens.
 */
export function computeSmtpAuthenticationOnchange(
  authentication: string,
): SmtpAuthenticationOnchange {
  if (authentication === 'gmail') {
    return {
      kind: 'gmail',
      smtpHost: GMAIL_SMTP_HOST,
      smtpEncryption: 'starttls_strict',
      smtpPort: GMAIL_SMTP_PORT,
    };
  }
  return {
    kind: 'reset-tokens',
    googleGmailRefreshToken: false,
    googleGmailAccessToken: false,
    googleGmailAccessTokenExpiration: false,
  };
}

export type FromFilterOnchange =
  | { readonly kind: 'set'; readonly fromFilter: string | null }
  | { readonly kind: 'none' };

/**
 * _on_change_smtp_user_gmail (ir_mail_server.py:46-50): a Gmail server's
 * from_filter follows smtp_user; other servers are untouched.
 */
export function computeFromFilterOnchange(
  authentication: string,
  smtpUser: string | null,
): FromFilterOnchange {
  return authentication === 'gmail' ? { kind: 'set', fromFilter: smtpUser } : { kind: 'none' };
}

export interface GmailMailServerInput {
  readonly name: string;
  readonly smtpPass: string | null;
  readonly smtpEncryption: string | null;
  readonly smtpUser: string | null;
}

export type GmailValidation =
  | { readonly valid: true }
  | { readonly valid: false; readonly message: string };

/**
 * _check_use_google_gmail_service (ir_mail_server.py:52-69): a Gmail server
 * needs an empty password, STARTTLS and a username, checked in that order.
 * Odoo raises UserError on the first failure; the port returns its message.
 */
export function validateGmailMailServer(input: GmailMailServerInput): GmailValidation {
  if (input.smtpPass) {
    return {
      valid: false,
      message:
        `Please leave the password field empty for Gmail mail server “${input.name}”. ` +
        'The OAuth process does not require it',
    };
  }
  if (input.smtpEncryption !== 'starttls' && input.smtpEncryption !== 'starttls_strict') {
    return {
      valid: false,
      message:
        `Incorrect Connection Security for Gmail mail server “${input.name}”. ` +
        'Please set it to "TLS (STARTTLS)".',
    };
  }
  if (!input.smtpUser) {
    return {
      valid: false,
      message:
        'Please fill the "Username" field with your Gmail username (your email address). ' +
        'This should be the same account as the one used for the Gmail OAuthentication Token.',
    };
  }
  return { valid: true };
}

/** _smtp_login__ branch (ir_mail_server.py:71-78): XOAUTH2 only for one Gmail server. */
export function usesGmailSmtpLogin(serverCount: number, authentication: string): boolean {
  return serverCount === 1 && authentication === 'gmail';
}
