// Pure ports of pos_razorpay payment-side decisions (JS payment interface,
// pinned 67611077d3ee).

export const RAZORPAY_REFERENCE_MISMATCH_ERROR = 'Reference number mismatched';
export const RAZORPAY_NEGATIVE_AMOUNT_ERROR = 'Cannot process transactions with negative amount.';
export const RAZORPAY_QUEUE_MESSAGE =
  'Payment has been queued. You may choose to wait for the payment to initiate on terminal or proceed to cancel this transaction';
export const RAZORPAY_INACTIVITY_ERROR = 'Transaction failed due to inactivity';

/** payment_razorpay.js: amount < 0 is rejected for non-refund orders. */
export function canProcessRazorpayPayment(amount: number, isRefundOrder: boolean): boolean {
  if (amount < 0 && !isRefundOrder) return false;
  return true;
}

/**
 * Compose the hash input used by Odoo JS for the external reference number
 * (payment_razorpay.js:177-183). The actual SHA1 is performed by the caller or
 * by hashRazorpayReference.
 */
export function buildRazorpayReferenceHashInput(input: {
  readonly configId: number | string;
  readonly orderUuid: string;
  readonly paymentMethodId: number | string;
  readonly currencyName: string;
  readonly amount: number;
  readonly sequenceNumber: number;
}): string {
  return [
    String(input.configId),
    input.orderUuid,
    String(input.paymentMethodId),
    input.currencyName,
    String(input.amount),
    String(input.sequenceNumber),
  ].join('/');
}

/**
 * SHA1 hash of the reference input, matching Odoo's Sha1.hash(...) usage.
 * Uses Bun's CryptoHasher when available.
 */
export function hashRazorpayReference(input: string): string {
  const hasher = new Bun.CryptoHasher('sha1');
  hasher.update(input);
  return hasher.digest('hex');
}

export function buildRazorpayReferenceId(input: {
  readonly configId: number | string;
  readonly orderUuid: string;
  readonly paymentMethodId: number | string;
  readonly currencyName: string;
  readonly amount: number;
  readonly sequenceNumber: number;
}): string {
  return hashRazorpayReference(buildRazorpayReferenceHashInput(input));
}

/**
 * Status/response handlers compare externalRefNumber to the local payment
 * reference (payment_razorpay.js:140-146, 333-338).
 */
export function isRazorpayReferenceMatch(
  expectedReference: string | null | undefined,
  actualReference: string | null | undefined,
): boolean {
  return (actualReference ?? null) === (expectedReference ?? null);
}

/**
 * JS converts Razorpay times (milliseconds in GMT+5:30) to UTC by subtracting
 * 19800000 ms before serializing (payment_razorpay.js:355-360, 346-349).
 */
export const RAZORPAY_GMT55_OFFSET_MS = 19_800_000;

export function razorpayCreatedTimeToUtcMs(createdTimeMs: number): number {
  return createdTimeMs - RAZORPAY_GMT55_OFFSET_MS;
}

export function formatRazorpayUtcIso(createdTimeMs: number): string {
  return new Date(razorpayCreatedTimeToUtcMs(createdTimeMs)).toISOString();
}

/** The polling loop waits 10s between status calls (payment_razorpay.js:10). */
export const RAZORPAY_POLL_TIMEOUT_MS = 10_000;
/** Inactivity cancels after 90s (payment_razorpay.js:363-365). */
export const RAZORPAY_INACTIVITY_TIMEOUT_MS = 90_000;
