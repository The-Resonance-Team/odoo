// Errors for the places where Odoo raises a Python exception instead of
// returning a value.
//
// Source: odoo-old/addons/auth_totp/ (pinned 67611077d3ee)
//   models/res_users.py:78,104  base64.b32decode raises binascii.Error on a
//                              malformed secret
//   models/ir_http.py:14       int() raises ValueError on a non-numeric token
//   wizard/auth_totp_wizard.py:60-62  the wizard catches that ValueError
//
// Neither exception is an Odoo API: they come from the standard library, so
// the port names them with a stable code.

export type TotpErrorCode = 'invalid-secret' | 'invalid-code-format';

export class TotpError extends Error {
  readonly code: TotpErrorCode;

  constructor(code: TotpErrorCode, message: string) {
    super(message);
    this.name = 'TotpError';
    this.code = code;
  }
}
