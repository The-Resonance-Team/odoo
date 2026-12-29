// Odoo 20 source: odoo-old/addons/pos_self_order_pine_labs (pinned ref 67611077d3ee)
// models/pos_payment_method.py and controllers/orders.py and static/src/app/pine_labs.js

export const PINE_LABS_PROVIDER = 'pine_labs' as const;

export const PINE_LABS_HMAC_SCOPE = 'pos_self_order_pine_labs' as const;

export const PINE_LABS_TXN_APPROVED = 'TXN APPROVED' as const;

// Pine Labs processes amounts in paisa (1 INR = 100 paisa). The same conversion
// is applied server-side (_payment_request_from_kiosk) and client-side (cancelPayment).
export const PINE_LABS_PAISA_FACTOR = 100 as const;

export const PINE_LABS_POLL_INTERVAL_MS = 5_000 as const;

// The kiosk auto-cancels after 110 seconds of inactivity.
export const PINE_LABS_INACTIVITY_TIMEOUT_MS = 110_000 as const;

export const PINE_LABS_KIOSK_ROUTES = {
  fetchPaymentStatus: '/pos-self-order/pine-labs-fetch-payment-status/',
  cancelTransaction: '/pos-self-order/pine-labs-cancel-transaction/',
} as const;

export type PineLabsKioskRoute =
  (typeof PINE_LABS_KIOSK_ROUTES)[keyof typeof PINE_LABS_KIOSK_ROUTES];
