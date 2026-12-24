// Pure ports of Odoo 20 payment_redsys const.py (:7-48).
// The LazyTranslate messages become plain English strings; translation stays
// with the caller.

/** `DEFAULT_PAYMENT_METHOD_CODES` (const.py:8): the primary methods to activate. */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set(['bizum', 'card']);

/** `PAYMENT_METHODS_MAPPING` (const.py:11-19): payment method code to Redsys code. */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = Object.freeze({
  bizum: 'z',
  card: 'C',
  visa: '1',
  mastercard: '2',
  amex: '8',
  diners: '6',
  jcb: '9',
});

export interface ErrorCodeGroup {
  readonly codes: readonly number[];
  readonly message: string;
}

/** `ERROR_CODE_GROUPS` (const.py:23-36), in declaration order. */
export const ERROR_CODE_GROUPS: readonly ErrorCodeGroup[] = [
  { codes: [102, 115, 129, 191, 201, 9064, 9093, 9253], message: 'Invalid card details.' },
  {
    codes: [110, 116, 121, 162, 193, 9261],
    message: 'Insufficient funds or limit exceeded.',
  },
  {
    codes: [106, 112, 117, 123, 126, 184, 187, 195, 206, 9104, 9999],
    message: 'Authentication failed.',
  },
  {
    codes: [104, 114, 130, 204, 950, 9078, 9218, 9256, 9257],
    message: 'Operation not allowed for this card or payment method.',
  },
  {
    codes: [101, 107, 118, 125, 163, 171, 172, 173, 174, 180, 181, 182, 190, 202, 290, 9094],
    message: 'Transaction declined by the bank.',
  },
  {
    codes: [904, 909, 912, 913, 940, 941, 944, 945, 965, 9997, 9998],
    message: 'Technical error. Please try again later.',
  },
];

/** `ERROR_CODE_MAPPING` (const.py:37-39): four-digit code to message. */
export const ERROR_CODE_MAPPING: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(
    ERROR_CODE_GROUPS.flatMap(({ codes, message }) =>
      codes.map((code) => [String(code).padStart(4, '0'), message]),
    ),
  ) as Record<string, string>,
);

export interface PaymentStatusMapping {
  readonly done: ReadonlySet<string>;
  readonly cancel: ReadonlySet<string>;
  readonly error: ReadonlySet<string>;
}

function fourDigitSequence(count: number): string[] {
  return Array.from({ length: count }, (_, index) => String(index).padStart(4, '0'));
}

/** `PAYMENT_STATUS_MAPPING` (const.py:43-48). */
export const PAYMENT_STATUS_MAPPING: PaymentStatusMapping = {
  done: new Set([...fourDigitSequence(100), '0400', '0900']),
  cancel: new Set(['9915']),
  error: new Set(Object.keys(ERROR_CODE_MAPPING)),
};

/**
 * `const.PAYMENT_METHODS_MAPPING.get(code, "C")` (payment_transaction.py:132-134):
 * the Redsys paymethod code, card when the method is unknown or absent.
 */
export function redsysPaymentMethodCode(code: string | null | undefined): string {
  return (code && PAYMENT_METHODS_MAPPING[code]) || 'C';
}

/**
 * The pure half of `payment.provider._get_pm_from_code`
 * (payment/models/payment_provider.py:1269-1271): the Redsys-specific brand is
 * inverted through the mapping; an unknown brand is returned unchanged. The
 * payment.method record lookup is the caller's.
 */
export function genericPaymentMethodCode(
  providerCode: string | null | undefined,
): string | undefined {
  if (!providerCode) return undefined;
  for (const [genericCode, specificCode] of Object.entries(PAYMENT_METHODS_MAPPING)) {
    if (specificCode === providerCode) return genericCode;
  }
  return providerCode;
}
