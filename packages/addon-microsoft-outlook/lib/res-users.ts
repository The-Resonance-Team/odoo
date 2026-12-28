// res.users Outlook setup decisions.
// Source: odoo-old/addons/microsoft_outlook/models/res_users.py:14-35.

import { OUTLOOK_PERSONAL_SMTP_HOST } from './constants';

/** The mail-server setup values built by _get_mail_server_values. */
export interface MailServerSetupValues {
  readonly smtp_host?: string;
  readonly smtp_authentication?: string;
  readonly [key: string]: unknown;
}

/**
 * _get_mail_server_values (res_users.py:14-23): Outlook overrides the SMTP
 * host and authentication on top of the base values (Python dict |=).
 */
export function computeMailServerValues(
  serverType: string,
  baseValues: MailServerSetupValues = {},
): MailServerSetupValues {
  if (serverType !== 'outlook') return baseValues;
  return {
    ...baseValues,
    smtp_host: OUTLOOK_PERSONAL_SMTP_HOST,
    smtp_authentication: 'outlook',
  };
}

/**
 * _get_mail_server_setup_end_action branch (res_users.py:24-29): an Outlook
 * SMTP server ends the setup by opening the Outlook authorization URI.
 */
export function isOutlookSetupEndAction(smtpAuthentication: string): boolean {
  return smtpAuthentication === 'outlook';
}
