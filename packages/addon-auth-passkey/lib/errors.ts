// Domain errors of the Odoo 20 auth_passkey port.
//
// Odoo raises AccessDenied, UserError or one of the vendored webauthn
// exceptions. The port keeps one error class with an explicit code so the
// caller decides which Odoo exception to raise; the message is the Odoo or
// webauthn message verbatim where Odoo has one.

/** One code per failure the Odoo code distinguishes. */
export type PasskeyErrorCode =
  | 'missing-challenge'
  | 'unknown-passkey'
  | 'incorrect-passkey'
  | 'missing-registration'
  | 'invalid-json-structure'
  | 'invalid-authentication-response'
  | 'invalid-registration-response'
  | 'invalid-authenticator-data-structure'
  | 'invalid-backup-flags'
  | 'unsupported-algorithm';

/** The error every decision function throws. */
export class PasskeyError extends Error {
  readonly code: PasskeyErrorCode;

  constructor(code: PasskeyErrorCode, message: string) {
    super(message);
    this.name = 'PasskeyError';
    this.code = code;
  }
}
