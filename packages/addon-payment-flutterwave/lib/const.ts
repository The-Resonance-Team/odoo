// Ported from Odoo 20 `payment_flutterwave/const.py` and the provider
// selection in `models/payment_provider.py` (odoo-old commit 67611077d3ee).

/** The code of the payment provider, as used in `payment.provider.code`. */
export const PROVIDER_CODE = 'flutterwave';

/** `selection_add` entry of `payment.provider.code` (payment_provider.py:17-18). */
export const PROVIDER_SELECTION = { flutterwave: 'Flutterwave' } as const;

/** `ondelete` map of the `payment.provider.code` selection (payment_provider.py:17-18). */
export const PROVIDER_ON_DELETE = { flutterwave: 'set default' } as const;

/**
 * The currencies supported by Flutterwave, in ISO 4217 format.
 * See https://flutterwave.com/us/support/general/what-are-the-currencies-accepted-on-flutterwave.
 * Last website update: June 2022. Last seen online: 24 November 2022.
 */
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'GBP',
  'CAD',
  'XAF',
  'CLP',
  'COP',
  'EGP',
  'EUR',
  'GHS',
  'GNF',
  'KES',
  'MWK',
  'MAD',
  'NGN',
  'RWF',
  'SLL',
  'STD',
  'ZAR',
  'TZS',
  'UGX',
  'USD',
  'XOF',
  'ZMW',
];

/** The codes of the default primary payment methods to activate. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

/** Generic payment method code → Flutterwave-specific code. */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  bank_transfer: 'banktransfer',
};

/** The transaction-state buckets Flutterwave payment statuses map to. */
export type PaymentStatusCategory = 'pending' | 'done' | 'cancel' | 'error';

/** Mapping of transaction states to Flutterwave payment statuses. */
export const PAYMENT_STATUS_MAPPING: Readonly<Record<PaymentStatusCategory, readonly string[]>> = {
  pending: ['pending', 'pending auth'],
  done: ['successful'],
  cancel: ['cancelled'],
  error: ['failed'],
};
