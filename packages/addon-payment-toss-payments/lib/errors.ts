// Typed errors for values Odoo would reject with a Python exception.

export type TossPaymentsErrorCode = 'invalid-amount';

/**
 * A value Odoo would reject. `invalid-amount` stands for the TypeError or
 * ValueError raised by `float()` in payment_transaction.py:110.
 */
export class TossPaymentsError extends Error {
  readonly code: TossPaymentsErrorCode;

  constructor(code: TossPaymentsErrorCode, message: string) {
    super(message);
    this.name = 'TossPaymentsError';
    this.code = code;
  }
}
