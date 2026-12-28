// XOAUTH2 SASL arguments for Outlook SMTP/IMAP.
// Source: odoo-old/addons/microsoft_outlook/models/ir_mail_server.py:75-83 and
// odoo-old/addons/microsoft_outlook/models/fetchmail_server.py:45-56.

/** base64 of the SASL argument, as Python's base64.b64encode(auth_string.encode()). */
export function encodeXoauth2Param(oauth2String: string): string {
  return Buffer.from(oauth2String, 'utf8').toString('base64');
}

/** The SMTP AUTH command (ir_mail_server.py:77-80); connection.ehlo() stays the caller's. */
export function buildSmtpXoauth2Command(oauth2String: string): {
  readonly command: 'AUTH';
  readonly args: string;
} {
  return { command: 'AUTH', args: `XOAUTH2 ${encodeXoauth2Param(oauth2String)}` };
}

/** The IMAP authenticate call (fetchmail_server.py:53-54): XOAUTH2 answers every challenge with the SASL argument. */
export function buildImapXoauth2Authenticator(oauth2String: string): {
  readonly mechanism: 'XOAUTH2';
  readonly response: (challenge?: string) => string;
} {
  return { mechanism: 'XOAUTH2', response: () => oauth2String };
}
