// Port of the Odoo 20 float helpers the ETA payload relies on.
//
// Source: odoo-old/odoo/tools/float_utils.py:21-53,72-153,170-260,313-334,369-408
// and odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:447-468.
// This is a private copy of the helper math: pkg-currency and pkg-tax keep
// their own internal copies, and no package exposes float_round itself.

import { floatRepr } from '@odoo/pkg-tax';

export type RoundingMethod = 'UP' | 'DOWN' | 'HALF-UP' | 'HALF-DOWN' | 'HALF-EVEN';

export interface RoundPrecision {
  readonly precisionDigits?: number;
  readonly precisionRounding?: number;
}

function copysign(magnitude: number, signSource: number): number {
  const negative = signSource < 0 || (signSource === 0 && 1 / signSource === -Infinity);
  return negative ? -Math.abs(magnitude) : Math.abs(magnitude);
}

// Python's built-in round(float): half-to-even on the exact binary value.
function pyRound(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error(
      Number.isNaN(value)
        ? 'cannot convert float NaN to integer'
        : 'cannot convert float infinity to integer',
    );
  }
  const integral = Math.floor(value);
  const remainder = value - integral;
  if (remainder > 0.5) return integral + 1;
  if (remainder < 0.5) return integral;
  return integral % 2 === 0 ? integral : integral + 1;
}

// The round() compatibility shim at the top of float_utils.py.
function odooRound(value: number): number {
  const nearest = pyRound(value);
  if (pyRound(value + 1) - nearest !== 1) return value + copysign(0.5, value);
  return copysign(nearest, value);
}

function pyTrunc(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error(
      Number.isNaN(value)
        ? 'cannot convert float NaN to integer'
        : 'cannot convert float infinity to integer',
    );
  }
  const truncated = Math.trunc(value);
  return truncated === 0 ? 0 : truncated;
}

// _INVERTDICT is finite; float_invert's fallback formula covers the rest.
const INVERT_TABLE = new Map<number, number>([
  [1e-1, 1e1],
  [1e-2, 1e2],
  [1e-3, 1e3],
  [1e-4, 1e4],
  [1e-5, 1e5],
  [1e-6, 1e6],
  [1e-7, 1e7],
  [1e-8, 1e8],
  [1e-9, 1e9],
  [1e-10, 1e10],
  [2e-1, 5],
  [2e-2, 5e1],
  [2e-3, 5e2],
  [2e-4, 5e3],
  [2e-5, 5e4],
  [2e-6, 5e5],
  [2e-7, 5e6],
  [2e-8, 5e7],
  [2e-9, 5e8],
  [2e-10, 5e9],
  [5e-1, 2],
  [5e-2, 2e1],
  [5e-3, 2e2],
  [5e-4, 2e3],
  [5e-5, 2e4],
  [5e-6, 2e5],
  [5e-7, 2e6],
  [5e-8, 2e7],
  [5e-9, 2e8],
  [5e-10, 2e9],
]);

function floatInvert(value: number): number {
  const exact = INVERT_TABLE.get(value);
  if (exact !== undefined) return exact;
  const [coefficient, exponent] = value.toExponential(15).split('e');
  return Number(`${coefficient}e${-Number(exponent)}`) / Number(coefficient) ** 2;
}

function checkPrecision(options: RoundPrecision): number {
  const { precisionDigits, precisionRounding } = options;
  if (precisionRounding !== undefined && precisionDigits === undefined) {
    if (!(precisionRounding > 0))
      throw new Error(`precision_rounding must be positive, got ${precisionRounding}`);
    return precisionRounding;
  }
  if (precisionDigits !== undefined && precisionRounding === undefined) {
    if (!(Number.isInteger(precisionDigits) && precisionDigits >= 0)) {
      throw new Error(`precision_digits must be a non-negative integer, got ${precisionDigits}`);
    }
    return 10 ** -precisionDigits;
  }
  throw new Error('exactly one of precision_digits and precision_rounding must be specified');
}

export interface RoundOptions extends RoundPrecision {
  readonly roundingMethod?: RoundingMethod;
}

/** `float_round` (:72-153): normalize, correct the tie by one ULP epsilon, then de-normalize. */
export function floatRound(value: number, options: RoundOptions = {}): number {
  let factor = checkPrecision(options);
  if (factor === 0 || value === 0) return 0;

  let normalize = (v: number): number => v / factor;
  let denormalize = (v: number): number => v * factor;
  if (factor < 1) {
    factor = floatInvert(factor);
    const previous = normalize;
    normalize = denormalize;
    denormalize = previous;
  }

  const scaled = normalize(value);
  if (scaled === 0) throw new Error('math domain error');
  const epsilon = 2 ** (Math.log2(Math.abs(scaled)) - 50);
  const method = options.roundingMethod ?? 'HALF-UP';
  let result: number;
  switch (method) {
    case 'HALF-UP':
      result = odooRound(scaled + copysign(epsilon, scaled));
      break;
    case 'HALF-DOWN':
      result = odooRound(scaled - copysign(epsilon, scaled));
      break;
    case 'HALF-EVEN': {
      const integral = Math.floor(scaled);
      const remainder = Math.abs(scaled - integral);
      const isHalf = Math.abs(0.5 - remainder) < epsilon;
      result = isHalf ? integral + (Math.abs(integral % 2) === 1 ? 1 : 0) : odooRound(scaled);
      break;
    }
    case 'UP':
      result = pyTrunc(scaled + copysign(1 - epsilon, scaled));
      break;
    case 'DOWN':
      result = pyTrunc(scaled + copysign(epsilon, scaled));
      break;
    default:
      throw new Error(`unknown rounding method: ${String(method)}`);
  }
  return denormalize(result);
}

/** `float_is_zero` (:170-260): below the precision's epsilon. */
export function floatIsZero(value: number, options: RoundPrecision = {}): boolean {
  const epsilon = checkPrecision(options);
  return value === 0 || Math.abs(floatRound(value, { precisionRounding: epsilon })) < epsilon;
}

/** `float_compare` (:21-53): the rounded difference's sign, 0 when it is zero at the precision. */
export function floatCompare(
  left: number,
  right: number,
  options: RoundPrecision = {},
): -1 | 0 | 1 {
  const factor = checkPrecision(options);
  if (left === right) return 0;
  const delta =
    floatRound(left, { precisionRounding: factor }) -
    floatRound(right, { precisionRounding: factor });
  if (floatIsZero(delta, { precisionRounding: factor })) return 0;
  return delta < 0 ? -1 : 1;
}

/**
 * `json_float_round` (:369-408): a HALF-UP rounded value re-read from its
 * fixed-point representation, so JSON serialization prints at most
 * `precisionDigits` decimals. pkg-tax's `floatRepr` is the same `float_repr`.
 */
export function jsonFloatRound(
  value: number,
  precisionDigits: number,
  roundingMethod: RoundingMethod = 'HALF-UP',
): number {
  const rounded = floatRound(value, { precisionDigits, roundingMethod });
  return Number(floatRepr(rounded, precisionDigits));
}

/** `_l10n_eg_edi_round` (account_move.py:463-468): json_float_round at 5 digits. */
export function ediRound(amount: number, precisionDigits = 5): number {
  return jsonFloatRound(amount, precisionDigits);
}

export interface ExchangeRateLine {
  /** `display_type`: only 'product' lines are considered. */
  readonly displayType: string;
  readonly amountCurrency: number;
  /** Company-currency balance of the line. */
  readonly balance: number;
}

export interface ExchangeRateInput {
  readonly fromCurrencyName: string;
  readonly toCurrencyName: string;
  /** `from_currency.rounding`; defaults to 0.01 like the EGP/AED vectors. */
  readonly fromCurrencyRounding?: number;
  readonly lines: readonly ExchangeRateLine[];
}

/**
 * `_l10n_eg_edi_exchange_currency_rate` (account_move.py:447-461): recovers
 * the rate actually used from the first product line's rounded balance and
 * amount_currency; 1.0 when both currencies are the same, there are no lines,
 * or the amount currency rounds to zero.
 */
export function exchangeCurrencyRate(input: ExchangeRateInput): number {
  if (input.fromCurrencyName === input.toCurrencyName || input.lines.length === 0) return 1.0;
  const firstProductLine = input.lines.find((line) => line.displayType === 'product');
  if (!firstProductLine) return 1.0;
  const amountCurrency = firstProductLine.amountCurrency;
  if (floatIsZero(amountCurrency, { precisionRounding: input.fromCurrencyRounding ?? 0.01 }))
    return 1.0;
  return Math.abs(firstProductLine.balance / amountCurrency);
}
