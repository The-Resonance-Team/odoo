// Pure constants from Odoo 20 `payment_custom` (pinned odoo-old 67611077d3ee).
// Source: addons/payment_custom/const.py, controllers/main.py, __init__.py

/** The provider code added by this addon. models/payment_provider.py */
export const CUSTOM_PROVIDER_CODE = 'custom';

/** Custom flow modes. models/payment_provider.py */
export const CUSTOM_MODES = ['pay_on_invoice', 'wire_transfer'] as const;
export type CustomMode = (typeof CUSTOM_MODES)[number];

/**
 * The codes of the default primary payment methods to activate.
 * const.py: DEFAULT_PAYMENT_METHOD_CODES
 */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set([
  'pay_on_invoice',
  'wire_transfer',
]);

/**
 * The key used in payment.data payloads to confirm custom transactions.
 * const.py: CUSTOM_STATE_DONE_KEY = "confirmed"
 */
export const CUSTOM_STATE_DONE_KEY = 'confirmed';

/** HTTP route that records a custom payment. controllers/main.py */
export const CUSTOM_PROCESS_URL = '/payment/custom/process';

/** Redirect target after custom processing. controllers/main.py */
export const PAYMENT_STATUS_URL = '/payment/status';

/** The two custom_mode values that the hooks set up. __init__.py */
export const SETUP_CUSTOM_MODES: readonly CustomMode[] = ['pay_on_invoice', 'wire_transfer'];
