// Odoo 20 source: odoo-old/addons/pos_adyen
// - models/pos_payment_method.py (_get_hmac, _get_adyen_endpoints, _get_expected_message_header)
// - controllers/main.py (notification)
// - static/src/app/utils/payment/payment_adyen.js (POLLING_INTERVAL_MS, _adyenGetSaleId/_adyenPayData)

/** HMAC scope used by _get_hmac / controller verification. */
export const ADYEN_HMAC_SCOPE = 'pos_adyen_payment';

/** Adyen terminal API protocol version expected on notification headers. */
export const ADYEN_PROTOCOL_VERSION = '3.0';

/** POS Adyen webhook route (relative). */
export const ADYEN_NOTIFICATION_ROUTE = '/pos_adyen/notification';

/** Message categories accepted by the notification controller. */
export const ADYEN_NOTIFICATION_MESSAGE_CATEGORIES = ['Payment', 'Reversal'] as const;

/** Frontend polling interval for payment status checks (ms). */
export const ADYEN_POLLING_INTERVAL_MS = 5_000;

/** SaleToAcquirerData values used by the frontend. */
export const ADYEN_TENDER_OPTION_ASK_GRATUITY = 'AskGratuity';
export const ADYEN_AUTHORISATION_TYPE_PREAUTH = 'PreAuth';

export type AdyenOperation = 'terminal_request' | 'payment_status' | 'adjust' | 'capture';
export type AdyenEnvironment = 'test' | 'live';

export interface AdyenEndpoints {
  readonly terminal_request: string;
  readonly payment_status: string;
  readonly adjust: string;
  readonly capture: string;
}

/**
 * _get_adyen_endpoints() endpoint templates (%s = test|live).
 * Source: models/pos_payment_method.py:_get_adyen_endpoints
 */
export const ADYEN_ENDPOINT_TEMPLATES: AdyenEndpoints = {
  terminal_request: 'https://terminal-api-%s.adyen.com/async',
  payment_status: 'https://terminal-api-%s.adyen.com/sync',
  adjust: 'https://pal-%s.adyen.com/pal/servlet/Payment/v52/adjustAuthorisation',
  capture: 'https://pal-%s.adyen.com/pal/servlet/Payment/v52/capture',
};
