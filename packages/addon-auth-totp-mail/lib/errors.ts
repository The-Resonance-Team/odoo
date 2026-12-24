// Errors the ported auth_totp_mail decisions raise. Odoo raises AccessDenied
// or UserError with a translated message; the caller maps a TotpMailError to
// its own exception and translates the English source message.

export type TotpMailErrorCode = 'invalid-token' | 'no-email' | 'rate-limit';

export class TotpMailError extends Error {
  readonly code: TotpMailErrorCode;

  constructor(code: TotpMailErrorCode, message: string) {
    super(message);
    this.name = 'TotpMailError';
    this.code = code;
  }
}
