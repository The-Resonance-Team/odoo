// Pure data of Odoo 20 payment_aps.
// Source: odoo-old/addons/payment_aps @ 67611077d3ee.

/** The provider code used by every APS branch. */
export const PROVIDER_CODE = 'aps';

/** `code` selection entry (payment_provider.py:16-18). */
export const PROVIDER_SELECTION = { aps: 'Amazon Payment Services' } as const;

/** APS payment statuses grouped by transaction state (const.py:5). */
export const PAYMENT_STATUS_MAPPING = {
  pending: ['19'],
  done: ['14'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

/** Primary payment methods activated by default (const.py:8). */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set([
  'benefit',
  'knet',
  'mada',
  'meeza',
  'naps',
  'omannet',
]);

/** Redirect endpoints (payment_provider.py:56-61). */
export const API_URL_LIVE = 'https://checkout.payfort.com/FortAPI/paymentPage';
export const API_URL_TEST = 'https://sbcheckout.payfort.com/FortAPI/paymentPage';

/** Controller routes (controllers/main.py:15-16). */
export const RETURN_URL_PATH = '/payment/aps/return';
export const WEBHOOK_URL_PATH = '/payment/aps/webhook';
