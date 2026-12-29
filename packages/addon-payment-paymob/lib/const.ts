// Pure port of payment_paymob/const.py (Odoo 20 @ 67611077d3ee).
// Plain maps and lists only: no ORM, HTTP or storage.

/** Country code of the Paymob account -> currency code (const.py:5). */
export const CURRENCY_MAPPING = {
  AE: 'AED',
  EG: 'EGP',
  OM: 'OMR',
  SA: 'SAR',
} as const;

export type PaymobCountryCode = keyof typeof CURRENCY_MAPPING;
export type PaymobCurrencyCode = (typeof CURRENCY_MAPPING)[PaymobCountryCode];

/** Currency code -> decimals Paymob rounds Visa payments down to (const.py:7-9). */
export const VISA_CURRENCY_DECIMALS: Readonly<Record<string, number>> = { OMR: 2 };

/** Country code of the Paymob account -> API URL prefix (const.py:11-12). */
export const API_MAPPING = {
  AE: 'uae',
  EG: 'accept',
  OM: 'oman',
  SA: 'ksa',
} as const;

/** Paymob gateway type -> Odoo payment method code (const.py:14-32). */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  VPC: 'card',
  MIGS: 'card',
  UIG: 'mobile_wallet_eg',
  CAGG: 'kiosk',
  HALAN: 'halan',
  SYMPL: 'sympl',
  VALU: 'valu',
  AMANV3: 'aman',
  SOUHOOLAV3: 'souhoola',
  CONTACT: 'contact',
  PREMIUM6: 'premium_card',
  FORSA: 'forsa',
  TABBY: 'tabby',
  TAMARA: 'tamara',
  STCPAY: 'stcpay',
  OMANNET: 'omannet',
};

/**
 * The default primary payment method codes (const.py:34-35). Odoo stores a
 * set; a ReadonlySet keeps the membership semantics without an order.
 */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['card']);

/**
 * The fields read from a notification and joined in this order to compute
 * the signature (const.py:37-59). The order is the signature.
 */
export const SIGNATURE_FIELDS = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
  'success',
] as const;

export type SignatureField = (typeof SIGNATURE_FIELDS)[number];

/**
 * The country codes accepted by the provider country field domain
 * (payment_provider.py:28): list(API_MAPPING.keys()), in declaration order.
 */
export const PAYMOB_COUNTRY_CODES: readonly PaymobCountryCode[] = Object.keys(
  API_MAPPING,
) as PaymobCountryCode[];
