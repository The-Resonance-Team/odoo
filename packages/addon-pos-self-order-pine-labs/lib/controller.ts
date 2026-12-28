import { PINE_LABS_TXN_APPROVED } from './constants';
import { toPaisa } from './payment-method';

// Odoo 20: controllers/orders.py
// Pure decisions extracted from pine_labs_fetch_payment_status and
// pine_labs_cancel_transaction. HTTP/ORM orchestration stays in Odoo.

export type PineLabsStatusResponse = {
  status?: string;
  data?: Record<string, unknown> | null;
  plutusTransactionReferenceID?: string | number | null;
  [key: string]: unknown;
};

export function isPineLabsTxnApproved(
  response: PineLabsStatusResponse | null | undefined,
): boolean {
  return response?.status === PINE_LABS_TXN_APPROVED;
}

export type PineLabsRecordedPayment = {
  paymentMethodId: number | string;
  pineLabsPlutusTransactionRef?: string | number | null;
  transactionId?: string | number | null;
};

/**
 * Odoo rejects a duplicate status check when a payment already exists for the
 * same payment method, Plutus reference and transaction log id.
 */
export function isDuplicatePineLabsPayment(
  payments: readonly PineLabsRecordedPayment[],
  input: {
    paymentMethodId: number | string;
    plutusTransactionReferenceId: string | number | null | undefined;
    transactionId: string | number | null | undefined;
  },
): boolean {
  const ref = input.plutusTransactionReferenceId;
  const tx = input.transactionId;
  return payments.some(
    (p) =>
      String(p.paymentMethodId) === String(input.paymentMethodId) &&
      String(p.pineLabsPlutusTransactionRef ?? '') === String(ref ?? '') &&
      String(p.transactionId ?? '') === String(tx ?? ''),
  );
}

export type PineLabsApprovedPaymentValues = {
  amount: number;
  payment_method_id: number | string;
  cardholder_name: unknown;
  transaction_id: unknown;
  payment_status: 'done';
  pos_order_id: number | string;
  payment_method_authcode: unknown;
  card_brand: unknown;
  payment_method_issuer_bank: unknown;
  card_no: string | undefined;
  payment_method_payment_mode: unknown;
  payment_ref_no: string;
  pine_labs_plutus_transaction_ref: unknown;
};

/**
 * Maps an approved Pine Labs status response to the pos.payment values recorded
 * by the controller. Only called when status is TXN APPROVED.
 */
export function buildApprovedPineLabsPaymentValues(input: {
  orderAmountTotal: number;
  orderId: number | string;
  paymentMethodId: number | string;
  transactionNumber: string;
  statusResponse: PineLabsStatusResponse;
}): PineLabsApprovedPaymentValues {
  const data = (input.statusResponse.data ?? {}) as Record<string, unknown>;
  const cardNumber = data['Card Number'];
  return {
    amount: input.orderAmountTotal,
    payment_method_id: input.paymentMethodId,
    cardholder_name: data['Card Holder Name'],
    transaction_id: data['TransactionLogId'],
    payment_status: 'done',
    pos_order_id: input.orderId,
    payment_method_authcode: data['ApprovalCode'],
    card_brand: data['Card Type'],
    payment_method_issuer_bank: data['Acquirer Name'],
    card_no: typeof cardNumber === 'string' ? cardNumber.slice(-4) : undefined,
    payment_method_payment_mode: data['PaymentMode'],
    payment_ref_no: input.transactionNumber,
    pine_labs_plutus_transaction_ref: input.statusResponse.plutusTransactionReferenceID,
  };
}

export type PineLabsCancelRequest = {
  plutusTransactionReferenceID: string | number | null;
  amount: number;
  order_token: string | null | undefined;
};

/** Mirrors the kiosk cancel payload: amount in paisa plus Plutus ref and token. */
export function buildPineLabsCancelRequest(input: {
  amountTotal: number;
  plutusTransactionReferenceId: string | number | null;
  orderAccessToken: string | null | undefined;
}): PineLabsCancelRequest {
  return {
    plutusTransactionReferenceID: input.plutusTransactionReferenceId,
    amount: toPaisa(input.amountTotal),
    order_token: input.orderAccessToken,
  };
}

export type PineLabsFetchAccessInput = {
  orderConfigId: number | string;
  posConfigId: number | string;
  orderAccessToken: string | null | undefined;
  providedOrderToken: string | null | undefined;
  paymentMethodExists: boolean;
  paymentMethodId: number | string;
  configPaymentMethodIds: readonly (number | string)[];
};

/**
 * Controller access guard for both fetch-status and cancel routes: the order
 * must belong to the config and carry the provided order token, and the payment
 * method must exist and be configured on the POS.
 */
export function isPineLabsKioskRequestAllowed(input: PineLabsFetchAccessInput): boolean {
  const orderMatchesConfig = String(input.orderConfigId) === String(input.posConfigId);
  const tokenMatches =
    String(input.orderAccessToken ?? '') === String(input.providedOrderToken ?? '');
  const methodAllowed =
    input.paymentMethodExists &&
    input.configPaymentMethodIds.some((id) => String(id) === String(input.paymentMethodId));
  // Odoo searches with (id=config match AND access_token match) so missing tokens
  // only pass when both sides are equally missing; keep strict equality.
  return orderMatchesConfig && tokenMatches && methodAllowed;
}
