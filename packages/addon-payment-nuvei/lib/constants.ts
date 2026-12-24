// Pure data from Odoo 20 payment_nuvei.
// Source: odoo-old/addons/payment_nuvei/const.py (pinned 67611077d3ee)
// and the controller routes in controllers/main.py:17-18.

/** `SUPPORTED_CURRENCIES` (const.py:4): the ISO 4217 codes Nuvei accepts. */
export const SUPPORTED_CURRENCIES: readonly string[] = [
  'ARS',
  'BRL',
  'CAD',
  'CLP',
  'COP',
  'MXN',
  'PEN',
  'USD',
  'UYU',
];

/** `DEFAULT_PAYMENT_METHOD_CODES` (const.py:7): the primary methods enabled on setup. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

/** `INTEGER_METHODS` (const.py:10): methods that never accept decimals. */
export const INTEGER_METHODS: readonly string[] = ['webpay'];

/** `FULL_NAME_METHODS` (const.py:13): methods that need a first and a last name. */
export const FULL_NAME_METHODS: readonly string[] = ['boleto'];

/** `PAYMENT_METHODS_MAPPING` (const.py:16-27): Odoo primary code to Nuvei code. */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  astropay: 'apmgw_Astropay_TEF',
  boleto: 'apmgw_BOLETO',
  card: 'cc_card',
  nuvei_local: 'apmgw_Local_Payments',
  oxxopay: 'apmgw_OXXO_PAY',
  pix: 'apmgw_PIX',
  pse: 'apmgw_PSE',
  spei: 'apmgw_SPEI',
  webpay: 'apmgw_Webpay',
};

/** `SIGNATURE_KEYS` (const.py:29-37): the keys signed on incoming notifications. */
export const SIGNATURE_KEYS: readonly string[] = [
  'totalAmount',
  'currency',
  'responseTimeStamp',
  'PPP_TransactionID',
  'Status',
  'productId',
];

/** `PAYMENT_STATUS_MAPPING` (const.py:39-43): transaction state to Nuvei statuses. */
export const PAYMENT_STATUS_MAPPING = {
  pending: ['pending'],
  done: ['approved', 'ok'],
  error: ['declined', 'error', 'fail'],
} as const;

/** `NuveiController._return_url` (controllers/main.py:17). */
export const RETURN_URL = '/payment/nuvei/return';

/** `NuveiController._webhook_url` (controllers/main.py:18). */
export const WEBHOOK_URL = '/payment/nuvei/webhook';

/** Where the payment status page lives; both controller methods redirect or acknowledge it. */
export const PAYMENT_STATUS_ROUTE = '/payment/status';

/** `_nuvei_get_api_url` live branch (models/payment_provider.py:59-60). */
export const LIVE_API_URL = 'https://secure.safecharge.com/ppp/purchase.do';

/** `_nuvei_get_api_url` test branch (models/payment_provider.py:61). */
export const TEST_API_URL = 'https://ppp-test.safecharge.com/ppp/purchase.do';
