// fetchmail.server Gmail onchange and constraint decisions.
// Source: odoo-old/addons/google_gmail/models/fetchmail_server.py:14-59.

import { GMAIL_IMAP_HOST, GMAIL_IMAP_PORT } from './constants';

/** _compute_server_type_info Gmail text (fetchmail_server.py:16-19). */
export const GMAIL_SERVER_TYPE_INFO =
  'Connect your Gmail account with the OAuth Authentication process. \n' +
  'You will be redirected to the Gmail login page where you will ' +
  'need to accept the permission.';

/** _compute_server_type_info (fetchmail_server.py:14-20): Gmail gets its text, others the base text. */
export function computeServerTypeInfo(serverType: string, baseInfo: string): string {
  return serverType === 'gmail' ? GMAIL_SERVER_TYPE_INFO : baseInfo;
}

export type FetchmailValidation =
  | { readonly valid: true }
  | { readonly valid: false; readonly message: string };

/**
 * _check_use_google_gmail_service (fetchmail_server.py:22-26): a Gmail
 * incoming server requires SSL. Odoo raises UserError; the port returns it.
 */
export function validateGmailFetchmailServer(input: {
  readonly name: string;
  readonly serverType: string;
  readonly isSsl: boolean;
}): FetchmailValidation {
  if (input.serverType === 'gmail' && !input.isSsl) {
    return { valid: false, message: `SSL is required for server “${input.name}”.` };
  }
  return { valid: true };
}

export type FetchmailServerTypeOnchange =
  | {
      readonly kind: 'gmail';
      readonly server: string;
      readonly isSsl: true;
      readonly port: number;
    }
  | {
      readonly kind: 'reset-tokens';
      readonly googleGmailRefreshToken: false;
      readonly googleGmailAccessToken: false;
      readonly googleGmailAccessTokenExpiration: false;
    };

/**
 * onchange_server_type (fetchmail_server.py:28-39): Gmail incoming mail is
 * IMAP over SSL on 993; any other type clears the stored Gmail tokens.
 */
export function computeServerTypeOnchange(serverType: string): FetchmailServerTypeOnchange {
  if (serverType === 'gmail') {
    return { kind: 'gmail', server: GMAIL_IMAP_HOST, isSsl: true, port: GMAIL_IMAP_PORT };
  }
  return {
    kind: 'reset-tokens',
    googleGmailRefreshToken: false,
    googleGmailAccessToken: false,
    googleGmailAccessTokenExpiration: false,
  };
}

/**
 * _get_connection_type (fetchmail_server.py:54-59): Gmail always uses IMAP;
 * null means the caller falls back to the base implementation (POP or IMAP).
 */
export function getGmailConnectionType(serverType: string): 'imap' | null {
  return serverType === 'gmail' ? 'imap' : null;
}

/** _imap_login__ branch (fetchmail_server.py:41-52): XOAUTH2 only for Gmail. */
export function usesGmailImapLogin(serverType: string): boolean {
  return serverType === 'gmail';
}
