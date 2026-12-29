// fetchmail.server Outlook onchange and constraint decisions.
// Source: odoo-old/addons/microsoft_outlook/models/fetchmail_server.py:18-64.

import { OUTLOOK_IMAP_HOST, OUTLOOK_IMAP_PORT } from './constants';

/** _compute_server_type_info Outlook text (fetchmail_server.py:19-23). */
export const OUTLOOK_SERVER_TYPE_INFO =
  'Connect your personal Outlook account using OAuth. \n' +
  'You will be redirected to the Outlook login page to accept ' +
  'the permissions.';

/** _compute_server_type_info (fetchmail_server.py:18-24): Outlook gets its text, others the base text. */
export function computeServerTypeInfo(serverType: string, baseInfo: string): string {
  return serverType === 'outlook' ? OUTLOOK_SERVER_TYPE_INFO : baseInfo;
}

export type FetchmailValidation =
  | { readonly valid: true }
  | { readonly valid: false; readonly message: string };

/**
 * _check_use_microsoft_outlook_service (fetchmail_server.py:25-30): an Outlook
 * incoming server requires SSL. Odoo raises UserError; the port returns it.
 */
export function validateOutlookFetchmailServer(input: {
  readonly name: string;
  readonly serverType: string;
  readonly isSsl: boolean;
}): FetchmailValidation {
  if (input.serverType === 'outlook' && !input.isSsl) {
    return { valid: false, message: `SSL is required for server “${input.name}”.` };
  }
  return { valid: true };
}

export type FetchmailServerTypeOnchange =
  | {
      readonly kind: 'outlook';
      readonly server: string;
      readonly isSsl: true;
      readonly port: number;
    }
  | {
      readonly kind: 'reset-tokens';
      readonly microsoftOutlookRefreshToken: false;
      readonly microsoftOutlookAccessToken: false;
      readonly microsoftOutlookAccessTokenExpiration: false;
    };

/**
 * onchange_server_type (fetchmail_server.py:31-43): Outlook incoming mail is
 * IMAP over SSL on 993; any other type clears the stored Outlook tokens.
 */
export function computeServerTypeOnchange(serverType: string): FetchmailServerTypeOnchange {
  if (serverType === 'outlook') {
    return { kind: 'outlook', server: OUTLOOK_IMAP_HOST, isSsl: true, port: OUTLOOK_IMAP_PORT };
  }
  return {
    kind: 'reset-tokens',
    microsoftOutlookRefreshToken: false,
    microsoftOutlookAccessToken: false,
    microsoftOutlookAccessTokenExpiration: false,
  };
}

/**
 * _get_connection_type (fetchmail_server.py:58-64): Outlook always uses IMAP;
 * null means the caller falls back to the base implementation (POP or IMAP).
 */
export function getOutlookConnectionType(serverType: string): 'imap' | null {
  return serverType === 'outlook' ? 'imap' : null;
}

/** _imap_login__ branch (fetchmail_server.py:45-56): XOAUTH2 only for Outlook. */
export function usesOutlookImapLogin(serverType: string): boolean {
  return serverType === 'outlook';
}
