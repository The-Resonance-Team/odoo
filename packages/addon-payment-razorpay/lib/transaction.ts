// Pure payloads and decisions of payment_razorpay's payment.transaction
// extensions.
// Source: addons/payment_razorpay/models/payment_transaction.py (Odoo 20 @
// 67611077d3ee). API requests, recordsets, token records and the currency
// records stay with the caller; these functions take plain values.
import { FALLBACK_PAYMENT_METHOD_CODES, REDIRECT_PAYMENT_METHOD_CODES } from './const';
import { toMinorCurrencyUnits } from './currency';
import { tokenExpireAt } from './datetime';
import { urlEncode, urlJoin } from './url';

export interface CurrencyInfo {
  readonly name: string;
  /** `res.currency.decimal_places` after the CURRENCY_MINOR_UNITS override. */
  readonly decimalPlaces: number;
}

/** RazorpayController._return_url (controllers/main.py:18). */
export const RAZORPAY_RETURN_URL = '/payment/razorpay/return';

// Python slicing by code point, for partner names with astral characters.
function truncateCodePoints(value: string, max: number): string {
  const chars = [...value];
  return chars.length > max ? chars.slice(0, max).join('') : value;
}

export interface ProcessingValuesInput {
  readonly providerCode: string;
  readonly operation: string;
  readonly tokenize: boolean;
  readonly paymentMethodCode: string | null;
  readonly keyId: string | null;
  readonly publicToken: string | null;
  readonly customerId: string | null;
  readonly orderId: string | null;
  readonly baseUrl: string;
  readonly reference: string;
}

/**
 * `_get_specific_processing_values` (payment_transaction.py:26-56): null means
 * delegate to the base provider, {} means no specific values (token/offline
 * operations), otherwise the Razorpay values with the callback URL for
 * redirected payment methods.
 */
export function getSpecificProcessingValues(
  input: ProcessingValuesInput,
): Record<string, unknown> | null {
  if (input.providerCode !== 'razorpay') return null;
  if (input.operation === 'online_token' || input.operation === 'offline') return {};
  const values: Record<string, unknown> = {
    razorpay_key_id: input.keyId,
    razorpay_public_token: input.publicToken,
    razorpay_customer_id: input.customerId,
    is_tokenize_request: input.tokenize,
    razorpay_order_id: input.orderId,
  };
  if (
    input.paymentMethodCode !== null &&
    REDIRECT_PAYMENT_METHOD_CODES.has(input.paymentMethodCode)
  ) {
    values.callback_url = urlJoin(
      input.baseUrl,
      `${RAZORPAY_RETURN_URL}?${urlEncode({ reference: input.reference })}`,
    );
  }
  return values;
}

export interface CustomerPayload {
  readonly name: string;
  readonly email: string;
  readonly contact: string;
  readonly fail_existing: '0';
}

/**
 * The payload of `_razorpay_create_customer` (payment_transaction.py:58-80):
 * all commas in the partner name become spaces and the name is cut to 50 code
 * points; the phone is already validated.
 */
export function customerPayload(input: {
  readonly name: string;
  readonly email: string | null;
  readonly phone: string;
}): CustomerPayload {
  return {
    name: truncateCodePoints(input.name.replaceAll(',', ' '), 50),
    email: input.email || '',
    contact: input.phone,
    fail_existing: '0',
  };
}

export type PhoneValidationError = 'missing' | 'invalid';

export type PhoneValidationResult =
  | { readonly ok: true; readonly phone: string | null }
  | { readonly ok: false; readonly error: PhoneValidationError };

/**
 * `_validate_phone_number` (payment_transaction.py:82-101): a missing phone is
 * an error when tokenizing, and a formatter failure is always the invalid
 * error. The formatter is Odoo's `_phone_format` (phone_validation), passed in
 * because it belongs to another addon.
 */
export function validatePhoneNumber(input: {
  readonly phone: string | null;
  readonly tokenize: boolean;
  readonly formatPhone: (phone: string, raiseException: boolean) => string | null;
}): PhoneValidationResult {
  if (!input.phone && input.tokenize) return { ok: false, error: 'missing' };
  try {
    return { ok: true, phone: input.formatPhone(input.phone ?? '', input.tokenize) };
  } catch {
    return { ok: false, error: 'invalid' };
  }
}

/** The ValidationError/UserError message Odoo raises for a phone error. */
export function phoneValidationErrorMessage(error: PhoneValidationError): string {
  return error === 'missing' ? 'The phone number is missing.' : 'The phone number is invalid.';
}

export interface OrderPayloadInput {
  readonly amount: number;
  readonly currency: CurrencyInfo;
  readonly reference: string;
  /** The effective code: primary payment method or payment method. */
  readonly paymentMethodCode: string | null;
  readonly operation: string;
  readonly tokenize: boolean;
  readonly customerId?: string | null;
  readonly captureManually: boolean;
  /** `_razorpay_get_mandate_max_amount()`, in major units. */
  readonly mandateMaxAmount?: number;
  readonly now?: Date;
}

/**
 * `_razorpay_prepare_order_payload` (payment_transaction.py:121-162): the order
 * request payload, with the token block for direct/validation payments and the
 * manual-capture block.
 */
export function prepareOrderPayload(input: OrderPayloadInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    amount: toMinorCurrencyUnits(input.amount, input.currency.decimalPlaces),
    currency: input.currency.name,
    notes: { reference: input.reference },
  };
  if (
    input.paymentMethodCode === null ||
    !FALLBACK_PAYMENT_METHOD_CODES.has(input.paymentMethodCode)
  ) {
    payload.method = input.paymentMethodCode;
  }
  if (input.operation === 'online_direct' || input.operation === 'validation') {
    payload.customer_id = input.customerId ?? null;
    if (input.tokenize) {
      if (input.mandateMaxAmount === undefined || input.now === undefined) {
        throw new Error('mandateMaxAmount and now are required when tokenizing');
      }
      payload.token = {
        max_amount: toMinorCurrencyUnits(input.mandateMaxAmount, input.currency.decimalPlaces),
        expire_at: tokenExpireAt(input.now),
        frequency: 'as_presented',
      };
    }
  } else {
    payload.payment_capture = !input.captureManually;
  }
  if (input.captureManually) {
    payload.payment = {
      capture: 'manual',
      capture_options: { manual_expiry_period: 7200, refund_speed: 'normal' },
    };
  }
  return payload;
}

/**
 * The recurring-payment payload of `_send_payment_request` (payment_transaction
 * .py:199-253). The token provider reference is 'customer_id,token_id'; Python
 * tuple unpacking fails unless there are exactly two parts.
 */
export function recurringPaymentPayload(input: {
  readonly email: string | null;
  readonly contact: string | null;
  readonly orderAmount: number;
  readonly orderId: string;
  readonly currencyName: string;
  readonly tokenProviderRef: string;
  readonly reference: string;
}): Record<string, unknown> {
  const parts = input.tokenProviderRef.split(',');
  if (parts.length !== 2) {
    throw new Error(
      `cannot unpack token provider reference ${JSON.stringify(input.tokenProviderRef)} into customer and token ids`,
    );
  }
  const [customerId, tokenId] = parts;
  return {
    email: input.email,
    contact: input.contact,
    amount: input.orderAmount,
    currency: input.currencyName,
    order_id: input.orderId,
    customer_id: customerId,
    token: tokenId,
    description: input.reference,
    recurring: '1',
  };
}

/** The refund payload of `_send_refund_request` (payment_transaction.py:255-274). */
export function refundPayload(input: {
  readonly amount: number;
  readonly currency: CurrencyInfo;
  readonly reference: string;
}): { readonly amount: number; readonly notes: { readonly reference: string } } {
  return {
    amount: toMinorCurrencyUnits(-input.amount, input.currency.decimalPlaces),
    notes: { reference: input.reference },
  };
}

/** The capture payload of `_send_capture_request` (payment_transaction.py:276-288). */
export function capturePayload(input: {
  readonly amount: number;
  readonly currency: CurrencyInfo;
}): { readonly amount: number; readonly currency: string } {
  return {
    amount: toMinorCurrencyUnits(input.amount, input.currency.decimalPlaces),
    currency: input.currency.name,
  };
}

/** `_send_void_request` (payment_transaction.py:290-297): voiding is impossible. */
export function voidErrorMessage(): string {
  return "Transactions processed by Razorpay can't be manually voided from Odoo.";
}

/**
 * The reference prefix used by the retry guard (payment_transaction.py:208):
 * everything before the last '-', or the reference itself without one.
 */
export function referencePrefix(reference: string): string {
  return reference.replace(/-(?!.*-).*$/, '') || reference;
}

/** The lower bound of the retry guard: now minus 36 hours. */
export function retryGuardCutoff(now: Date): Date {
  return new Date(now.getTime() - 36 * 60 * 60 * 1000);
}

export type Domain = readonly (readonly [field: string, operator: string, value: unknown])[];

/**
 * The search domain of the retry guard (payment_transaction.py:209-219): a
 * pending token payment for the same token and reference prefix within 36
 * hours, excluding the current transaction.
 */
export function retryGuardDomain(input: {
  readonly tokenId: number;
  readonly referencePrefix: string;
  readonly cutoff: Date;
  readonly excludeId: number;
}): Domain {
  return [
    ['provider_code', '=', 'razorpay'],
    ['state', '=', 'pending'],
    ['token_id', '=', input.tokenId],
    ['operation', 'in', ['online_token', 'offline']],
    ['reference', '=like', `${input.referencePrefix}%`],
    ['create_date', '>=', input.cutoff],
    ['id', '!=', input.excludeId],
  ];
}

/** The error set when the retry guard finds an earlier pending payment. */
export function retryGuardErrorMessage(reference: string): string {
  return (
    `Your last payment ${reference} will soon be processed. Please wait up to 24 hours ` +
    'before trying again, or use another payment method.'
  );
}
