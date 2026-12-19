// XOAUTH2 SASL arguments for Gmail SMTP/IMAP.
// Source: odoo-old/addons/google_gmail/models/ir_mail_server.py:71-78 and
// odoo-old/addons/google_gmail/models/fetchmail_server.py:41-52.

/** base64 of the SASL argument, as Python's base64.b64encode(auth_string.encode()). */
export function encodeXoauth2Param(oauth2String: string): string {
  return Buffer.from(oauth2String, 'utf8').toString('base64');
}

/** The SMTP AUTH command (ir_mail_server.py:74-76); connection.ehlo() stays the caller's. */
export function buildSmtpXoauth2Command(oauth2String: string): {
  readonly command: 'AUTH';
  readonly args: string;
} {
  return { command: 'AUTH', args: `XOAUTH2 ${encodeXoauth2Param(oauth2String)}` };
}

/** The IMAP authenticate call (fetchmail_server.py:49-50): XOAUTH2 answers every challenge with the SASL argument. */
export function buildImapXoauth2Authenticator(oauth2String: string): {
  readonly mechanism: 'XOAUTH2';
  readonly response: (challenge?: string) => string;
} {
  return { mechanism: 'XOAUTH2', response: () => oauth2String };
}
