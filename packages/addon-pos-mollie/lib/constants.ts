// Odoo 20 source: odoo-old/addons/pos_mollie/models/pos_payment_method.py
//   (provider code "mollie", self-order actions, webhook/signature constants)
// Odoo 20 source: odoo-old/addons/payment_mollie/const.py (SUPPORTED_LOCALES)
// Odoo 20 source: odoo-old/addons/pos_mollie/controllers/webhook.py (route)

/** Mollie terminal payment provider code (pos.payment.method selection). */
export const MOLLIE_PROVIDER_CODE = 'mollie' as const;

/** POS self-order actions exposed by pos_mollie. */
export const MOLLIE_SELF_ORDER_ACTIONS = [
  'mollie_create_payment',
  'mollie_create_refund',
  'mollie_cancel_payment',
  'mollie_get_payment',
] as const;

/** Webhook route mounted by the pos_mollie controller. */
export const MOLLIE_WEBHOOK_ROUTE = '/pos_mollie/webhook' as const;

/** Scope passed to hash_sign / verify_hash_signed for the webhook payload. */
export const MOLLIE_SIGNATURE_SCOPE = 'pos_mollie' as const;

/**
 * Signed webhook payload expiration (hours). Mollie webhooks can retry for up
 * to 26 hours, so Odoo signs for 27 hours.
 */
export const MOLLIE_WEBHOOK_EXPIRATION_HOURS = 27;

/** Fallback locale when the user language is not supported by Mollie. */
export const MOLLIE_DEFAULT_LOCALE = 'en_US' as const;

/**
 * ISO 15897 locales supported by Mollie (payment_mollie.const.SUPPORTED_LOCALES).
 * Kept here because pos_mollie reads it from the payment_mollie addon.
 */
export const MOLLIE_SUPPORTED_LOCALES = [
  'en_US',
  'nl_NL',
  'nl_BE',
  'fr_FR',
  'fr_BE',
  'de_DE',
  'de_AT',
  'de_CH',
  'es_ES',
  'ca_ES',
  'pt_PT',
  'it_IT',
  'nb_NO',
  'sv_SE',
  'fi_FI',
  'da_DK',
  'is_IS',
  'hu_HU',
  'pl_PL',
  'lv_LV',
  'lt_LT',
] as const;

export type MollieSupportedLocale = (typeof MOLLIE_SUPPORTED_LOCALES)[number];
