import {
  PAYMENT_METHODS_MAPPING,
  PAYMENT_STATUS_MAPPING,
  PROVIDER_CODE,
  type PaymentStatusCategory,
} from './const';

export interface FlutterwaveCard {
  readonly type?: string;
  readonly token?: string;
  readonly last_4digits?: string;
}

export interface FlutterwaveCustomer {
  readonly email?: string;
}

export interface FlutterwaveAuthorization {
  readonly redirect?: string;
}

export interface FlutterwaveMeta {
  readonly authorization?: FlutterwaveAuthorization;
}

export interface FlutterwavePaymentData {
  readonly id?: string | number;
  readonly status?: string;
  readonly payment_type?: string;
  readonly card?: FlutterwaveCard;
  readonly customer?: FlutterwaveCustomer;
  readonly meta?: FlutterwaveMeta;
  readonly amount?: string | number;
  readonly currency?: string;
  readonly tx_ref?: string;
  readonly txRef?: string;
  readonly reference?: string;
}

// _apply_updates payment-method branch (payment_transaction.py:146-153)
export function mapPaymentMethodCode(code: string): string {
  return PAYMENT_METHODS_MAPPING[code] ?? code;
}

// _apply_updates payment-method branch (payment_transaction.py:147-149)
export function paymentMethodType(paymentData: FlutterwavePaymentData): string {
  const paymentType = paymentData.payment_type ?? '';
  if (paymentType !== 'card') return paymentType;
  const cardType = paymentData.card?.type;
  if (cardType === undefined) throw new TypeError("'NoneType' object has no attribute 'lower'");
  return cardType.toLowerCase();
}

// _apply_updates status branch (payment_transaction.py:155-175)
export function paymentStatusCategory(status: string): PaymentStatusCategory | null {
  const normalized = status.toLowerCase();
  for (const category of ['pending', 'done', 'cancel', 'error'] as const) {
    if (PAYMENT_STATUS_MAPPING[category].includes(normalized)) return category;
  }
  return null;
}

export type TransactionState = 'pending' | 'done' | 'canceled' | 'error';

export interface ApplyUpdatesPlan {
  readonly providerReference: string;
  readonly paymentMethodCode: string;
  readonly state: TransactionState;
  readonly errorMessage: string | null;
  readonly unknownStatus: string | null;
  readonly authorizationUrl: string | null;
}

// _apply_updates (payment_transaction.py:138-175). The ORM writes stay with the
// caller: the plan names the values the transaction would be updated with.
export function planApplyUpdates(paymentData: FlutterwavePaymentData): ApplyUpdatesPlan {
  if (paymentData.id === undefined || paymentData.id === null) {
    throw new Error("KeyError: 'id'");
  }
  if (paymentData.status === undefined) throw new Error("KeyError: 'status'");
  let providerReference = String(paymentData.id);
  const paymentMethodCode = mapPaymentMethodCode(paymentMethodType(paymentData));
  const status = paymentData.status.toLowerCase();
  const category = paymentStatusCategory(status);
  let authorizationUrl: string | null = null;
  if (category === 'pending') {
    authorizationUrl = paymentData.meta?.authorization?.redirect || null;
    // Set back to the actual value after moving away from pending.
    if (authorizationUrl) providerReference = authorizationUrl;
  }
  const state: TransactionState =
    category === 'pending'
      ? 'pending'
      : category === 'done'
        ? 'done'
        : category === 'cancel'
          ? 'canceled'
          : 'error';
  const errorMessage =
    category === 'error' ? '' : category === null ? `Unknown payment status: ${status}` : null;
  return {
    providerReference,
    paymentMethodCode,
    state,
    errorMessage,
    unknownStatus: category === null ? status : null,
    authorizationUrl,
  };
}

export interface ReferencePaymentData {
  readonly tx_ref?: string;
  readonly txRef?: string;
  readonly reference?: string;
}

// _extract_reference (payment_transaction.py:131-136). The non-Flutterwave
// branch mirrors the base `payment` default (`payment_data.get("reference")`).
export function extractReference(
  providerCode: string,
  paymentData: ReferencePaymentData,
): string | undefined {
  if (providerCode !== PROVIDER_CODE) return paymentData.reference;
  return paymentData.tx_ref || paymentData.txRef;
}

export interface AmountData {
  readonly amount: number;
  readonly currencyCode: string | null;
}

function pythonFloat(value: unknown): number {
  if (value === null || value === undefined) {
    throw new TypeError('float() argument must be a string or a real number, not NoneType');
  }
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  const text = String(value).trim();
  const parsed = text === '' ? Number.NaN : Number(text);
  if (Number.isNaN(parsed)) throw new Error(`could not convert string to float: ${String(value)}`);
  return parsed;
}

// _extract_amount_data (payment_transaction.py:177-184)
export function extractAmountData(paymentData: FlutterwavePaymentData): AmountData {
  return {
    amount: pythonFloat(paymentData.amount),
    currencyCode: paymentData.currency ?? null,
  };
}

export interface TokenValues {
  readonly paymentDetails: string;
  readonly providerRef: string;
  readonly flutterwaveCustomerEmail: string;
}

// _extract_token_values (payment_transaction.py:186-198)
export function extractTokenValues(
  paymentData: FlutterwavePaymentData,
): TokenValues | Record<string, never> {
  const card = paymentData.card;
  if (!card || card.token === undefined) return {};
  if (card.last_4digits === undefined) throw new Error("KeyError: 'last_4digits'");
  const email = paymentData.customer?.email;
  if (email === undefined) throw new Error("KeyError: 'email'");
  return {
    paymentDetails: card.last_4digits,
    providerRef: card.token,
    flutterwaveCustomerEmail: email,
  };
}

export interface AuthorizationPendingInput {
  readonly providerCode: string;
  readonly operation: string;
  readonly state: string;
  readonly providerReference: string | null | undefined;
}

// _flutterwave_is_authorization_pending (payment_transaction.py:200-211):
// filtered_domain [(provider_code, =, flutterwave), (operation, =, online_token),
// (state, =, pending), (provider_reference, ilike, https)].
export function isAuthorizationPending(input: AuthorizationPendingInput): boolean {
  return (
    input.providerCode === PROVIDER_CODE &&
    input.operation === 'online_token' &&
    input.state === 'pending' &&
    Boolean(input.providerReference?.toLowerCase().includes('https'))
  );
}
