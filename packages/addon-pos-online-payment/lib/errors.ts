// Odoo raises one of UserError, ValidationError or AccessError from the
// methods ported in this package. The rewrite keeps that distinction in the
// error code so the caller can map it back to its own error type.

export type PosOnlinePaymentErrorCode = 'user' | 'validation' | 'access';

/** A user-facing Odoo error message, carried as a plain Error. */
export class PosOnlinePaymentError extends Error {
  readonly code: PosOnlinePaymentErrorCode;

  constructor(code: PosOnlinePaymentErrorCode, message: string) {
    super(message);
    this.name = 'PosOnlinePaymentError';
    this.code = code;
  }
}
