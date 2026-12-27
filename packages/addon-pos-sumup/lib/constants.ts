// Odoo 20 pos_sumup constants.
// Source: odoo-old/addons/pos_sumup/models/pos_payment_method.py
//   SUMUP_API_URL          :15
//   return_url scope/hours :170-180
// Source: odoo-old/addons/pos_sumup/controllers/webhook.py
//   route / payload / bus  :13-58

/** SumUp public REST API base URL. */
export const SUMUP_API_URL = "https://api.sumup.com";

/** Webhook route registered by the addon (relative to the Odoo base URL). */
export const SUMUP_NOTIFICATION_ROUTE = "/pos_sumup/notification";

/** hash_sign / verify_hash_signed scope for the notification token. */
export const SUMUP_HASH_SCOPE = "pos_sumup";

/** Bus notification sent to the POS config channels on a webhook. */
export const SUMUP_BUS_CHANNEL = "SUMUP_LATEST_RESPONSE";

/** HTTP timeout (seconds) used by every SumUp request in Odoo. */
export const SUMUP_REQUEST_TIMEOUT_SECONDS = 10;

/** Signed notification token lifetime (hours), matching hash_sign default. */
export const SUMUP_TOKEN_EXPIRATION_HOURS = 1;
