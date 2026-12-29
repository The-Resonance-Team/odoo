// Pure ports of Odoo 20 pos_cashmatic behavior.
// Sources pinned at odoo-old 67611077d3ee:
// - addons/pos_cashmatic/models/pos_payment_method.py
// - addons/pos_cashmatic/static/src/cashmatic_service.js
// - addons/pos_cashmatic/static/src/app/payment_cashmatic.js
// The HTTP client, OWL service/component wiring, dialogs, currency formatting
// and ORM/view plumbing are out of scope; this module ports the pure decisions.

export const CENTS_PER_UNIT = 100;
export const HTTPS_PORT = 50301;
export const HTTP_PORT = 80;

export const POST_REQUESTS = {
  login: '/api/user/Login',
  renewToken: '/api/user/RenewToken',
  startPayment: '/api/transaction/StartPayment',
  cancelPayment: '/api/transaction/CancelPayment',
  activeTransaction: '/api/device/ActiveTransaction',
  lastTransaction: '/api/device/LastTransaction',
  startWithdrawal: '/api/transaction/StartWithdrawal',
} as const;

export type CashmaticOperation = (typeof POST_REQUESTS)[keyof typeof POST_REQUESTS];

export const CASHMATIC_PAYMENT_PROVIDER = 'cashmatic' as const;
export const CASHMATIC_PAYMENT_PROVIDER_LABEL = 'Cashmatic' as const;

export const CASHMATIC_POS_DATA_FIELDS = [
  'cashmatic_ip',
  'cashmatic_username',
  'cashmatic_password',
  'cashmatic_use_lna',
] as const;

export type CashmaticPosDataField = (typeof CASHMATIC_POS_DATA_FIELDS)[number];

export type CashmaticMachineSelection = readonly [value: string, label: string];

export type CashmaticActiveTransaction = {
  readonly operation: string;
  readonly inserted: number;
  readonly dispensed: number;
};

export type CashmaticLastTransaction = {
  readonly notDispensed: number;
};

export type CashmaticResponse<T> = {
  readonly code: number;
  readonly message: string;
  readonly data: T;
};

export type CashmaticPollDecision =
  | { readonly action: 'poll'; readonly inserted: number; readonly dispensed: number }
  | { readonly action: 'read_last' };

export type CashmaticPaymentKind = 'payment' | 'withdrawal';

/**
 * _get_cash_machine_selection (models/pos_payment_method.py): appends the
 * Cashmatic provider to the inherited selection.
 */
export function cashmaticMachineSelection(
  existing: readonly CashmaticMachineSelection[],
): CashmaticMachineSelection[] {
  return [...existing, [CASHMATIC_PAYMENT_PROVIDER, CASHMATIC_PAYMENT_PROVIDER_LABEL]];
}

/**
 * _load_pos_data_fields (models/pos_payment_method.py): adds the four Cashmatic
 * connection fields to the inherited POS data field list.
 */
export function cashmaticPosDataFields(existing: readonly string[]): string[] {
  return [...existing, ...CASHMATIC_POS_DATA_FIELDS];
}

/**
 * URL construction from CashmaticService._sendRequest (cashmatic_service.js).
 * forceHttp selects plain HTTP on port 80; otherwise the browser protocol is
 * kept and the HTTPS device port 50301 is used.
 */
export function buildCashmaticUrl(input: {
  readonly ip: string;
  readonly operation: string;
  readonly forceHttp: boolean;
  readonly locationProtocol: string;
}): string {
  const protocol = input.forceHttp ? 'http:' : input.locationProtocol;
  const port = input.forceHttp ? HTTP_PORT : HTTPS_PORT;
  return `${protocol}//${input.ip}:${port}${input.operation}`;
}

/** Amount conversion used by PaymentCashmatic.sendPaymentRequest. */
export function toCashmaticCents(amount: number): number {
  return Math.round(amount * CENTS_PER_UNIT);
}

/**
 * cashmaticAmountToPosAmount (payment_cashmatic.js): converts cents back to a
 * currency amount. The POS rounds with the currency; the caller supplies that
 * rounding so this stays pure and currency-agnostic.
 */
export function fromCashmaticCents(
  amountInCents: number,
  round: (amount: number) => number = (amount) => amount,
): number {
  return round(amountInCents / CENTS_PER_UNIT);
}

/**
 * sendPaymentRequest (payment_cashmatic.js): a negative line amount is a
 * withdrawal; the device receives the absolute cents value.
 */
export function cashmaticPaymentKind(amountInCents: number): CashmaticPaymentKind {
  return amountInCents < 0 ? 'withdrawal' : 'payment';
}

export function cashmaticRequestAmount(amountInCents: number): number {
  return Math.abs(amountInCents);
}

/** The operation endpoint for a payment amount. */
export function cashmaticPaymentOperation(amountInCents: number): CashmaticOperation {
  return amountInCents < 0 ? POST_REQUESTS.startWithdrawal : POST_REQUESTS.startPayment;
}

/**
 * CashmaticService._cashmaticStatus: when the active transaction is not idle,
 * the caller records inserted/dispensed and polls again after 200ms; when idle,
 * the caller reads lastTransaction and returns notDispensed.
 */
export function decideCashmaticPoll(
  active: Pick<CashmaticActiveTransaction, 'operation' | 'inserted' | 'dispensed'>,
): CashmaticPollDecision {
  if (active.operation !== 'idle') {
    return { action: 'poll', inserted: active.inserted, dispensed: active.dispensed };
  }
  return { action: 'read_last' };
}

export const CASHMATIC_POLL_DELAY_MS = 200;

/**
 * CashmaticService._sendRequest transport mapping: timeout/abort becomes the
 * translated "Cashmatic device unreachable" error in Odoo.
 */
export function isCashmaticTimeoutErrorName(name: string): boolean {
  return name === 'TimeoutError' || name === 'AbortError';
}

export const CASHMATIC_DEVICE_UNREACHABLE_MESSAGE = 'Cashmatic device unreachable';

export function cashmaticErrorMessageForTransport(errorName: string): string | null {
  return isCashmaticTimeoutErrorName(errorName) ? CASHMATIC_DEVICE_UNREACHABLE_MESSAGE : null;
}

/**
 * CashmaticService._cashmaticStatus: 401/403 means the token must be renewed or
 * the session re-logged before retrying the status poll.
 */
export function isCashmaticAuthFailureStatus(status: number): boolean {
  return status === 401 || status === 403;
}

/**
 * CashmaticService._sendRequest: a non-ok HTTP response raises a CashmaticError
 * carrying statusText and status.
 */
export function cashmaticHttpError(statusText: string, status: number): Error & { status: number } {
  const error = new Error(statusText) as Error & { status: number };
  error.name = 'CashmaticError';
  error.status = status;
  return error;
}

/**
 * CashmaticService._sendRequest: a JSON body whose code is not 0 raises an
 * Error with the device message.
 */
export function cashmaticResponseErrorMessage(
  body: Pick<CashmaticResponse<unknown>, 'code' | 'message'>,
): string | null {
  return body.code !== 0 ? body.message : null;
}

/**
 * CashmaticService.renewOrLogin: a renew response is usable only when it
 * carries a token; otherwise the caller falls back to login.
 */
export function cashmaticTokenFromResponse(
  data: { readonly token?: string | null } | null | undefined,
): string | null {
  if (!data?.token) {
    return null;
  }
  return data.token;
}

/** The actionable POS payment line statuses for the Cashmatic frontend. */
export const CASHMATIC_ACTIONABLE_PAYMENT_STATUSES = ['waiting', 'waitingCancel'] as const;

export type CashmaticPaymentLine = {
  readonly paymentMethodId: unknown;
  readonly paymentStatus: string;
};

/**
 * PaymentCashmatic.paymentLine: the current line is the waiting/waitingCancel
 * line for this payment method.
 */
export function isActionableCashmaticPaymentLine(
  line: CashmaticPaymentLine,
  paymentMethodId: unknown,
): boolean {
  return (
    line.paymentMethodId === paymentMethodId &&
    (CASHMATIC_ACTIONABLE_PAYMENT_STATUSES as readonly string[]).includes(line.paymentStatus)
  );
}

export function findActionableCashmaticPaymentLine<T extends CashmaticPaymentLine>(
  lines: readonly T[],
  paymentMethodId: unknown,
): T | null {
  return lines.find((line) => isActionableCashmaticPaymentLine(line, paymentMethodId)) ?? null;
}

/**
 * PaymentCashmatic: after a successful device transaction, a positive
 * notDispensed amount must be reported to the operator.
 */
export function shouldReportNotDispensed(notDispensed: number): boolean {
  return notDispensed > 0;
}

export function cashmaticPaymentFailedMessage(errorMessage: string): string {
  return `Cashmatic payment failed: ${errorMessage}`;
}

export function cashmaticCancellationFailedMessage(errorMessage: string): string {
  return `Cashmatic cancellation failed: ${errorMessage}`;
}

export function cashmaticDispenseErrorMessage(formattedAmount: string): string {
  return `The cash machine could not dispense ${formattedAmount}. Please give the remaining amount to the customer manually.`;
}

export const CASHMATIC_ERROR_TITLE = 'Cash Machine Error';
