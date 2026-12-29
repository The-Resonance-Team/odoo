export interface StripePaymentMethodDetails {
  readonly type?: string;
  readonly card_present?: {
    readonly brand?: string | null;
    readonly network?: string | null;
    readonly overcapture_supported?: boolean | null;
  } | null;
  readonly interac_present?: { readonly brand?: string | null } | null;
}

export interface StripeChargeLike {
  readonly id: string;
  readonly payment_method_details?: StripePaymentMethodDetails | null;
}

export interface StripeProcessPaymentLike {
  readonly paymentIntent?: {
    readonly charges?: { readonly data?: readonly StripeChargeLike[] } | null;
  } | null;
}

/** getCardBrandFromPaymentMethodDetails: card_present brand, else interac, else empty. */
export function getCardBrandFromPaymentMethodDetails(
  details: StripePaymentMethodDetails | null | undefined,
): string {
  return details?.card_present?.brand || details?.interac_present?.brand || '';
}

/**
 * _getCapturedCardAndTransactionId: interac and Australian eftpos charges are
 * treated as already captured (no separate capture call). Returns
 * [cardType, transactionId] or [false, false].
 */
export function getCapturedCardAndTransactionId(
  processPayment: StripeProcessPaymentLike,
): readonly [cardType: string | false, transactionId: string | false] {
  const charges = processPayment.paymentIntent?.charges;
  if (!charges) return [false, false];
  const intentCharge = charges.data?.[0];
  if (!intentCharge) return [false, false];
  const details = intentCharge.payment_method_details;
  const network = details?.card_present?.network;
  if (details?.type === 'interac_present') {
    return ['interac', intentCharge.id];
  }
  const brand = getCardBrandFromPaymentMethodDetails(details);
  if (network === 'eftpos_au') {
    return [brand, intentCharge.id];
  }
  return [false, false];
}

export interface StripeAdjustableLine {
  readonly paymentProvider: string | undefined;
  readonly cardType: string | null | undefined;
  readonly stripeCardPresentNetwork: string | null | undefined;
  readonly stripeOvercaptureSupported: boolean | null | undefined;
}

export interface StripeAdjustableConfig {
  readonly setTipAfterPayment: boolean;
}

/**
 * canBeAdjusted: a Stripe line can be adjusted for tip after payment when tip-
 * after-payment is enabled, it is a Stripe line, not interac, not eftpos_au,
 * and overcapture is not explicitly unsupported.
 */
export function canBeAdjustedStripeLine(
  line: StripeAdjustableLine,
  config: StripeAdjustableConfig,
): boolean {
  return (
    config.setTipAfterPayment &&
    line.paymentProvider === 'stripe' &&
    line.cardType !== 'interac' &&
    line.stripeCardPresentNetwork !== 'eftpos_au' &&
    line.stripeOvercaptureSupported !== false
  );
}

export type CaptureAfterPaymentDecision =
  | { readonly action: 'defer'; readonly reason: 'tip-adjustable' }
  | { readonly action: 'capture'; readonly warnOvercaptureUnsupported: boolean };

/**
 * Decision behind captureAfterPayment: defer when the line can be adjusted;
 * otherwise capture now, warning when tip-after-payment was requested but the
 * reader/card does not support overcapture.
 */
export function decideCaptureAfterPayment(input: {
  readonly line: StripeAdjustableLine;
  readonly config: StripeAdjustableConfig;
}): CaptureAfterPaymentDecision {
  if (canBeAdjustedStripeLine(input.line, input.config)) {
    return { action: 'defer', reason: 'tip-adjustable' };
  }
  return {
    action: 'capture',
    warnOvercaptureUnsupported:
      input.config.setTipAfterPayment && input.line.stripeOvercaptureSupported === false,
  };
}

export interface StripePaymentLineLike {
  readonly amount: number;
  readonly paymentMethodPaymentProvider: string | undefined;
}

export interface StripeRefundMatchInput {
  readonly isRefundOrder: boolean;
  readonly amountDueAbs: number;
  readonly refundedOrderPaymentLines: readonly StripePaymentLineLike[];
}

/**
 * Payment screen override: for a Stripe refund, find a matching refunded Stripe
 * payment line with amount >= amount due (absolute). Returns the index or -1.
 */
export function findStripeRefundMatch(input: StripeRefundMatchInput): number {
  if (!input.isRefundOrder) return -1;
  return input.refundedOrderPaymentLines.findIndex(
    (line) => line.paymentMethodPaymentProvider === 'stripe' && line.amount >= input.amountDueAbs,
  );
}

/** Tip screen override: on Stripe, a zero-tip validation must still capture. */
export function shouldCaptureOnZeroTipValidation(input: {
  readonly inputTipAmountIsZero: boolean;
  readonly orderIsSynced: boolean;
  readonly isRestaurantModule: boolean;
  readonly paymentProvider: string | undefined;
}): boolean {
  return (
    input.inputTipAmountIsZero &&
    (input.orderIsSynced || !input.isRestaurantModule) &&
    input.paymentProvider === 'stripe'
  );
}
