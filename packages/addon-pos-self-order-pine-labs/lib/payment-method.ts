import { PINE_LABS_HMAC_SCOPE, PINE_LABS_PAISA_FACTOR } from './constants';

// Odoo 20: models/pos_payment_method.py
// _pine_labs_get_transaction_number and _pine_labs_sign_transaction, plus the
// kiosk payment request/response shaping in _payment_request_from_kiosk.

export type PineLabsTransactionNumberInput = {
  configId: number | string;
  orderUuid: string;
  paymentMethodId: number | string;
  currencyName: string;
  amountTotal: number | string;
};

/**
 * Deterministic reference binding a Pine Labs transaction to an order and its amount.
 * Odoo: f'{order.config_id.id}/{order.uuid}/{self.id}/{order.currency_id.name}/{order.amount_total}'
 */
export function buildPineLabsTransactionNumber(input: PineLabsTransactionNumberInput): string {
  return `${input.configId}/${input.orderUuid}/${input.paymentMethodId}/${input.currencyName}/${input.amountTotal}`;
}

/**
 * The message Odoo signs/binds for a Plutus reference.
 * Odoo: f'{plutusTransactionReferenceID}/{transactionNumber}'
 */
export function buildPineLabsSignaturePayload(
  plutusTransactionReferenceId: string,
  transactionNumber: string,
): string {
  return `${plutusTransactionReferenceId}/${transactionNumber}`;
}

/**
 * Odoo tools.misc.hmac signs repr((scope, message)) with HMAC-SHA256 keyed by
 * database.secret and returns a hex digest. We reproduce the signed payload
 * shape so callers can verify with the same key material.
 */
export function buildPineLabsHmacMessage(scope: string, message: string): string {
  return `(${pythonRepr(scope)}, ${pythonRepr(message)})`;
}

function pythonRepr(value: string): string {
  // Odoo's hmac() passes the tuple to Python repr(); for the ASCII
  // scope/message values used here, Python repr uses single quotes and escapes
  // backslashes and single quotes. This keeps the port faithful for real inputs.
  const escaped = value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return `'${escaped}'`;
}

function toBytes(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

/**
 * HMAC-SHA256 hex digest over the Odoo hmac message payload. The secret is the
 * Odoo database secret (or an explicit test secret); the caller owns it.
 */
export function signPineLabsHmacSha256(secret: string, scope: string, message: string): string {
  const hasher = new Bun.CryptoHasher('sha256', toBytes(secret));
  hasher.update(toBytes(buildPineLabsHmacMessage(scope, message)));
  return hasher.digest('hex');
}

/**
 * Constant-time string comparison. Odoo uses consteq/hmac.compare_digest so a
 * mismatched signature cannot be probed by timing.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const aa = toBytes(a);
  const bb = toBytes(b);
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < aa.length; i++) diff |= aa[i]! ^ bb[i]!;
  return diff === 0;
}

export type PineLabsSignatureCheckInput = {
  secret: string;
  plutusTransactionReferenceId: string | null | undefined;
  transactionNumber: string;
  providedSignature: string | null | undefined;
  scope?: string;
};

/**
 * Mirrors the controller guard:
 * reject when the Plutus reference is missing, or when the provided signature
 * is not exactly the HMAC for (reference, transaction number).
 */
export function isPineLabsSignatureValid(input: PineLabsSignatureCheckInput): boolean {
  const ref = String(input.plutusTransactionReferenceId ?? '');
  if (!ref) return false;
  const expected = signPineLabsHmacSha256(
    input.secret,
    input.scope ?? PINE_LABS_HMAC_SCOPE,
    buildPineLabsSignaturePayload(ref, input.transactionNumber),
  );
  return constantTimeEqual(String(input.providedSignature ?? ''), expected);
}

export type PineLabsKioskPaymentRequest = {
  amount: number;
  transactionNumber: string;
  sequenceNumber: '1';
};

/** Amount is sent in paisa (INR * 100), as in _payment_request_from_kiosk. */
export function toPaisa(amountTotal: number): number {
  return amountTotal * PINE_LABS_PAISA_FACTOR;
}

export function buildKioskPaymentRequest(input: {
  amountTotal: number;
  transactionNumber: string;
}): PineLabsKioskPaymentRequest {
  return {
    amount: toPaisa(input.amountTotal),
    transactionNumber: input.transactionNumber,
    sequenceNumber: '1',
  };
}

export type PineLabsPaymentResponse = {
  plutusTransactionReferenceID?: string | number | null;
  [key: string]: unknown;
};

export type PineLabsEnrichedPaymentResponse = PineLabsPaymentResponse & {
  payment_ref_no: string;
  pine_labs_signature?: string;
};

/**
 * Mirrors _payment_request_from_kiosk: attach the deterministic ref number and
 * the signature binding the Plutus reference to that transaction number.
 */
export function enrichKioskPaymentResponse(
  response: PineLabsPaymentResponse,
  input: { transactionNumber: string; secret: string; scope?: string },
): PineLabsEnrichedPaymentResponse {
  const enriched: PineLabsEnrichedPaymentResponse = {
    ...response,
    payment_ref_no: input.transactionNumber,
  };
  const ref = response.plutusTransactionReferenceID;
  if (ref !== undefined && ref !== null && String(ref) !== '') {
    enriched.pine_labs_signature = signPineLabsHmacSha256(
      input.secret,
      input.scope ?? PINE_LABS_HMAC_SCOPE,
      buildPineLabsSignaturePayload(String(ref), input.transactionNumber),
    );
  }
  return enriched;
}
