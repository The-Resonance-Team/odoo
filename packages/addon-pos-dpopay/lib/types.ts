/**
 * DPO Pay payment mode as configured on pos.payment.method.
 * Odoo 20 `pos_dpopay` stores this as a selection: card or momo.
 */
export type DpopayPaymentMode = 'card' | 'momo';

/**
 * DPO Pay endpoint names accepted by `PosPaymentMethod.send_dpopay_request`.
 */
export type DpopayEndpoint =
  | 'start-transaction'
  | 'get-result'
  | 'get-status'
  | 'cancel-transaction';

/**
 * Minimal DPO Pay terminal/payment-method config needed by the pure helpers.
 */
export interface DpopayMethodConfig {
  /** `dpopay_test_mode`: sandbox when true, production when false. */
  testMode: boolean;
  /** `dpopay_tid`: terminal id. */
  tid: string;
  /** `dpopay_mid`: merchant id. */
  mid: string;
  /** `dpopay_chain_id`: Chain-ID header value. */
  chainId: string;
  /** `dpopay_payment_mode`: card or mobile money. */
  paymentMode: DpopayPaymentMode;
}

/**
 * Generic JSON-like DPO Pay response payload. The real API is dynamic; helpers
 * read only the fields Odoo 20's pos_dpopay addon reads.
 */
export type DpopayResponse = Record<string, unknown>;

/**
 * Result of interpreting a DPO Pay payment status poll response.
 */
export type DpopayPaymentStatusDecision =
  | { kind: 'error'; message: string | null; lineStatus: 'retry' | 'force_done' }
  | { kind: 'offline' }
  | { kind: 'declined' }
  | { kind: 'unsuccessful' }
  | { kind: 'complete'; sourceId: string | null }
  | { kind: 'poll' };

/**
 * POS payment line update built from a DPO Pay transaction result response.
 * Field names match `pos.payment` storage fields added by pos_dpopay.
 */
export interface DpopayTransactionResultUpdate {
  payment_method_issuer_bank: unknown;
  payment_method_authcode: unknown;
  cardholder_name: unknown;
  card_no: string | undefined;
  card_brand: unknown;
  payment_method_payment_mode: string;
  dpopay_rrn: unknown;
  payment_date: string | undefined;
  dpopay_transaction_ref?: unknown;
  dpopay_mobile_money_phone?: string | undefined;
}
