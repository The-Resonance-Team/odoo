// Typed errors for the decisions the Authorize.Net integration makes.
// Sources: odoo-old/addons/payment_authorize/
//   models/payment_provider.py  _limit_available_currency_ids (ValidationError)
//   models/authorize_request.py get_transaction_details       (ValidationError)
//   controllers/main.py         authorize_payment             (ValidationError)
//   models/authorize_request.py _prepare_tx_data              (AssertionError)
// The English source message is kept; callers translate it.

export type PaymentAuthorizeErrorCode =
  | 'invalid-currency-count'
  | 'transaction-details-unavailable'
  | 'tampered-payment-data'
  | 'transaction-not-found'
  | 'invalid-payment-data'
  | 'invalid-base-url'
  | 'webhook-signature-missing'
  | 'webhook-signature-invalid';

export class PaymentAuthorizeError extends Error {
  readonly code: PaymentAuthorizeErrorCode;

  constructor(code: PaymentAuthorizeErrorCode, message: string) {
    super(message);
    this.name = 'PaymentAuthorizeError';
    this.code = code;
  }
}
