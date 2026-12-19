// res.users Gmail setup decisions.
// Source: odoo-old/addons/google_gmail/models/res_users.py:9-28.

import { GMAIL_SMTP_HOST } from './constants';

/** The mail-server setup values built by _get_mail_server_values. */
export interface MailServerSetupValues {
  readonly smtp_host?: string;
  readonly smtp_authentication?: string;
  readonly [key: string]: unknown;
}

/**
 * _get_mail_server_values (res_users.py:14-22): Gmail overrides the SMTP host
 * and authentication on top of the base values (Python dict `|=`).
 */
export function computeMailServerValues(
  serverType: string,
  baseValues: MailServerSetupValues = {},
): MailServerSetupValues {
  if (serverType !== 'gmail') return baseValues;
  return {
    ...baseValues,
    smtp_host: GMAIL_SMTP_HOST,
    smtp_authentication: 'gmail',
  };
}

/**
 * _get_mail_server_setup_end_action branch (res_users.py:24-28): a Gmail SMTP
 * server ends the setup by opening the Gmail authorization URI.
 */
export function isGmailSetupEndAction(smtpAuthentication: string): boolean {
  return smtpAuthentication === 'gmail';
}
