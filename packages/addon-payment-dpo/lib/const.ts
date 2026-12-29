// Static DPO values. Source: odoo-old/addons/payment_dpo/const.py and the
// provider/transaction overrides (pinned 67611077d3ee).

/** The `payment.provider.code` of the DPO provider. */
export const DPO_PROVIDER_CODE = 'dpo';

/** Base URL of the DPO API v6 (`payment_provider.py:40`). */
export const DPO_API_BASE_URL = 'https://secure.3gdirectpay.com/API/v6/';

/**
 * DPO hosted payment page (`payment_transaction.py:32`). `payv2.php`
 * redirects to `payv3.php`, dropping POSTed params, so the redirect is a GET.
 */
export const DPO_PAYMENT_PAGE_URL = 'https://secure.3gdirectpay.com/payv2.php';

/** Headers sent with every DPO API request (`payment_provider.py:46`). */
export const DPO_REQUEST_HEADERS: Readonly<Record<string, string>> = {
  'Content-Type': 'application/xml; charset=utf-8',
};

/** The transaction status buckets of `PAYMENT_STATUS_MAPPING`. */
export type DpoPaymentStatus = 'pending' | 'authorized' | 'done' | 'cancel' | 'error';

/**
 * Mapping of transaction states to DPO payment statuses
 * (`const.py:5-11`, https://docs.dpopay.com/api/index.html).
 */
export const PAYMENT_STATUS_MAPPING: Readonly<Record<DpoPaymentStatus, readonly string[]>> = {
  pending: ['003', '007'],
  authorized: ['001', '005'],
  done: ['000', '002'],
  cancel: ['900', '901', '902', '903', '904', '950'],
  error: ['801', '802', '803', '804'],
};

/**
 * The codes of the default primary payment methods to activate
 * (`const.py:14`). Odoo uses a set; order carries no meaning.
 */
export const DEFAULT_PAYMENT_METHOD_CODES: readonly string[] = ['card', 'mobile'];

/** Mapping of payment method codes to DPO codes (`const.py:17`). */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  card: 'CC',
  mobile: 'MO',
};
