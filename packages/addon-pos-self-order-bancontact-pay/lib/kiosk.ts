// Pure ports of the pos_self_order_bancontact_pay decisions in Odoo 20.
// Source: odoo-old/addons/pos_self_order_bancontact_pay/ (pinned 67611077d3ee):
//   models/pos_payment_method.py  _check_unsupported_kiosks  :10-14
//   models/pos_config.py          _check_unsupported_kiosks  :10-14
//   controllers/webhook.py        _notify_pos                :5-18
//                                 _get_bancontact_error_message :20-25
//   controllers/kiosk.py          bancontact_pay_create_payment_from_kiosk :10-28
// The ORM constrains, HTTP routes, auth, bus notifications and the OWL
// frontend patches stay in the caller.

// --- values ----------------------------------------------------------------

/** Bancontact Pay usage (pos_bancontact_pay.payment_provider usage field). */
export type BancontactUsage = 'display' | 'sticker' | (string & {});

/** POS config self-ordering mode (pos_self_order). */
export type SelfOrderingMode =
  | 'nothing'
  | 'consultation'
  | 'mobile'
  | 'kiosk'
  | (string & {});

/** Provider code of the Bancontact Pay terminal. */
export const BANCONTACT_PROVIDER = 'bancontact_pay';

/** Bus notification sent to a kiosk after a Bancontact webhook. */
export const BANCONTACT_KIOSK_NOTIFICATION = 'FINALIZE_BANCONTACT_PAY_KIOSK_PAYMENT';

/** The payment method values the kiosk-sticker constraint reads. */
export interface PaymentMethodRef {
  readonly paymentProvider: string | null;
  readonly bancontactUsage: BancontactUsage | string | null;
}

/** The POS config values the kiosk-sticker constraint reads. */
export interface PosConfigRef {
  readonly selfOrderingMode: SelfOrderingMode | null;
}

// --- kiosk sticker constraint ----------------------------------------------

/**
 * A Bancontact Pay sticker is the static QR variant (usage "sticker").
 * Mirrors the two model constrains: provider == "bancontact_pay" and usage
 * == "sticker".
 */
export function isBancontactSticker(method: PaymentMethodRef): boolean {
  return (
    method.paymentProvider === BANCONTACT_PROVIDER && method.bancontactUsage === 'sticker'
  );
}

/**
 * _check_unsupported_kiosks (pos_payment_method.py:10-14 and
 * pos_config.py:10-14): a kiosk config cannot be paired with a Bancontact Pay
 * sticker method. The same decision is enforced from both sides of the
 * relation; this helper is the shared pure check.
 */
export function isKioskStickerUnsupported(
  config: PosConfigRef,
  method: PaymentMethodRef,
): boolean {
  return config.selfOrderingMode === 'kiosk' && isBancontactSticker(method);
}

/**
 * Returns the first configured method that makes a kiosk config unsupported,
 * or null when the combination is valid. Preserves the "any" semantics of the
 * Odoo constrains (one offending method is enough to reject).
 */
export function findUnsupportedKioskStickerMethod(
  config: PosConfigRef,
  methods: readonly PaymentMethodRef[],
): PaymentMethodRef | null {
  for (const method of methods) {
    if (isKioskStickerUnsupported(config, method)) {
      return method;
    }
  }
  return null;
}

// --- webhook notification --------------------------------------------------

/**
 * _get_bancontact_error_message (controllers/webhook.py:20-25): human
 * message for terminal Bancontact statuses surfaced to the kiosk. Only
 * CANCELLED and EXPIRED carry a specific message; other statuses (including
 * success and generic failures) return null, matching Odoo.
 */
export function getBancontactErrorMessage(bancontactStatus: string): string | null {
  if (bancontactStatus === 'CANCELLED') {
    return 'Payment cancelled';
  }
  if (bancontactStatus === 'EXPIRED') {
    return 'Payment expired';
  }
  return null;
}

/** Payload sent to the kiosk over the FINALIZE_BANCONTACT_PAY_KIOSK_PAYMENT bus. */
export interface KioskBancontactNotification {
  readonly status: 'success' | 'fail';
  readonly error: string | null;
  readonly bancontactId: string;
}

/**
 * _notify_pos (controllers/webhook.py:5-18): after the base Bancontact
 * notification, a kiosk config also receives a kiosk-specific finalization
 * message. Non-kiosk configs produce no extra notification (null).
 */
export function planKioskWebhookNotification(input: {
  readonly selfOrderingMode: SelfOrderingMode | null;
  readonly bancontactId: string;
  readonly bancontactStatus: string;
}): KioskBancontactNotification | null {
  if (input.selfOrderingMode !== 'kiosk') {
    return null;
  }
  return {
    status: input.bancontactStatus === 'SUCCEEDED' ? 'success' : 'fail',
    error: getBancontactErrorMessage(input.bancontactStatus),
    bancontactId: input.bancontactId,
  };
}

// --- kiosk payment creation ------------------------------------------------

/** Input needed to validate and build a kiosk Bancontact payment request. */
export interface KioskPaymentRequest {
  readonly orderExists: boolean;
  readonly methodExists: boolean;
  readonly methodPaymentProvider: string | null;
  readonly methodConfigIds: readonly bigint[];
  readonly configId: bigint;
  readonly lineUuid: string;
  readonly orderAmountTotal: number;
  readonly orderCurrencyName: string;
  readonly companyName: string;
  readonly configName: string;
}

/** Payload forwarded to pos.payment.method.create_bancontact_payment. */
export interface KioskBancontactPaymentPayload {
  readonly uuid: string;
  readonly configId: bigint;
  readonly amount: number;
  readonly currency: string;
  readonly description: string;
}

export type KioskPaymentRequestResult =
  | { readonly ok: true; readonly payload: KioskBancontactPaymentPayload }
  | { readonly ok: false; readonly reason: 'unauthorized' };

/**
 * bancontact_pay_create_payment_from_kiosk (controllers/kiosk.py:10-28): the
 * kiosk may create a Bancontact payment only when the order exists, the method
 * exists, the method is a Bancontact provider and the method is configured on
 * the POS config. Otherwise the request is unauthorized. On success the
 * payload matches the Odoo controller exactly, including the description
 * format ("Payment at {company}\nKiosk: {config}").
 */
export function buildKioskBancontactPaymentRequest(
  request: KioskPaymentRequest,
): KioskPaymentRequestResult {
  const methodBelongsToConfig = request.methodConfigIds.includes(request.configId);
  if (
    !request.orderExists ||
    !request.methodExists ||
    request.methodPaymentProvider !== BANCONTACT_PROVIDER ||
    !methodBelongsToConfig
  ) {
    return { ok: false, reason: 'unauthorized' };
  }
  return {
    ok: true,
    payload: {
      uuid: request.lineUuid,
      configId: request.configId,
      amount: request.orderAmountTotal,
      currency: request.orderCurrencyName,
      description: `Payment at ${request.companyName}\nKiosk: ${request.configName}`,
    },
  };
}
