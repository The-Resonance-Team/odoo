// Odoo 20 pos_mercado_pago constants (models/mercado_pago_pos_request.py,
// controllers/main.py). Values are the pinned 20.0 source at 67611077d3ee.

/** Mercado Pago POS API base URL. */
export const MERCADO_PAGO_API_ENDPOINT = "https://api.mercadopago.com";

/**
 * Request timeout in seconds in Odoo (requests.request timeout=10).
 * Named with the Odoo unit to avoid a silent ms/seconds mismatch.
 */
export const MERCADO_PAGO_REQUEST_TIMEOUT_SECONDS = 10;

/**
 * Identifies Odoo as the integrator. Not a secret; sent in the order body
 * under `integration_data.platform_id` (Orders API).
 */
export const MERCADO_PAGO_PLATFORM_ID = "dev_cdf1cfac242111ef9fdebe8d845d0987";

/** Webhook route registered by the pos_mercado_pago controller. */
export const MERCADO_PAGO_WEBHOOK_ROUTE = "/pos_mercado_pago/notification";

/** Terminal provider code added to pos.payment.method selection. */
export const MERCADO_PAGO_PROVIDER_CODE = "mercado_pago" as const;

/** Terminal provider label added to pos.payment.method selection. */
export const MERCADO_PAGO_PROVIDER_LABEL = "Mercado Pago";

/** Provider selection tuple, as Odoo appends it. */
export const MERCADO_PAGO_PROVIDER_SELECTION = [
  MERCADO_PAGO_PROVIDER_CODE,
  MERCADO_PAGO_PROVIDER_LABEL,
] as const;

/** Self-order actions exposed by the Mercado Pago payment method. */
export const MERCADO_PAGO_SELF_ORDER_ACTIONS = [
  "mp_order_create",
  "mp_order_get",
] as const;

/**
 * External reference format: `<session>_<payment_method>_<uuid>` where the
 * uuid is 8-4-4-4-12 lowercase hex. Odoo parses it with re.fullmatch.
 */
export const MERCADO_PAGO_EXTERNAL_REFERENCE_PATTERN =
  "(\\d+)_(\\d+)_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";
