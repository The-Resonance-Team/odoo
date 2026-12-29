/**
 * Pure decisions mirrored from the POS frontend (payment_safaricom.js).
 * OWL dialogs, RPC, and payment-line mutation are out of scope.
 */

export interface PaymentLineLike {
  readonly amount: number;
}

/** Odoo JS: `_validatePaymentLine` - line must exist, amount >= 0, integer. */
export function validateSafaricomPaymentLine(
  line: PaymentLineLike | null | undefined,
): { ok: true } | { ok: false; reason: 'missing' | 'negative' | 'not_integer' } {
  if (!line) {
    return { ok: false, reason: 'missing' };
  }
  if (line.amount < 0) {
    return { ok: false, reason: 'negative' };
  }
  if (!Number.isInteger(line.amount)) {
    return { ok: false, reason: 'not_integer' };
  }
  return { ok: true };
}

/** Odoo JS: account reference falls back to order uuid when name is missing or '/'. */
export function resolveMpesaAccountReference(
  orderName: string | null | undefined,
  orderUuid: string,
): string {
  if (orderName && orderName !== '/') {
    return orderName;
  }
  return orderUuid;
}

/** Odoo JS: transaction description falls back when name is missing or '/'. */
export function resolveMpesaTransactionDesc(orderName: string | null | undefined): string {
  if (orderName && orderName !== '/') {
    return `Payment for ${orderName}`;
  }
  return 'POS Payment';
}

/** Odoo JS: Lipa na M-PESA QR ref is `sessionId-sequenceNumber`. */
export function buildLipaNaMpesaQrRef(
  sessionId: number | string,
  sequenceNumber: number | string,
): string {
  return `${sessionId}-${sequenceNumber}`;
}
