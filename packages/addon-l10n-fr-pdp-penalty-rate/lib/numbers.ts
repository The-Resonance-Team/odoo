/**
 * Numeric helpers: Odoo's float rounding and the `formatLang` subset this
 * addon uses for late payment penalty rates.
 */

export type RoundingMethod = 'HALF-UP' | 'HALF-DOWN' | 'HALF-EVEN' | 'UP' | 'DOWN';

/** Field precision of every penalty rate in the addon (`digits=(16, 2)`). */
export const RATE_DECIMAL_DIGITS = 2;

/** Default rate of the move and company penalty fields. */
export const DEFAULT_LATE_PAYMENT_PENALTIES_RATE = 10;

/** Python's round(): nearest integer, ties to even. */
function pythonRound(value: number): number {
  const floor = Math.floor(value);
  const difference = value - floor;
  if (difference > 0.5) {
    return floor + 1;
  }
  if (difference < 0.5) {
    return floor;
  }
  return Math.abs(floor % 2) === 1 ? floor + 1 : floor;
}

/** Invert a float with Odoo's extended accuracy (`float_utils.py:413-424`). */
function floatInvert(value: number): number {
  const [coefficient, exponent] = value.toExponential(15).split('e');
  return Number(`${coefficient}e${-Number(exponent)}`) / Number(coefficient) ** 2;
}

/**
 * Round a float at a decimal precision.
 *
 * Mirrors `float_round` (`odoo/tools/float_utils.py:72-152`), including the
 * epsilon that compensates for IEEE-754 representation error and the
 * normalize/round/denormalize steps. All five Odoo rounding methods are
 * ported; only `HALF-UP` and `HALF-EVEN` are exercised by this package's
 * tests, and `HALF-UP` is what the ORM uses when it rounds a `Float` field to
 * its `digits` (`odoo/orm/fields_numeric.py:169-174`).
 */
export function floatRound(
  value: number,
  precisionDigits: number,
  roundingMethod: RoundingMethod = 'HALF-UP',
): number {
  let roundingFactor = 10 ** -precisionDigits;
  if (roundingFactor === 0 || value === 0) {
    return 0;
  }

  let normalize = (valueToNormalize: number): number => valueToNormalize / roundingFactor;
  let denormalize = (valueToDenormalize: number): number => valueToDenormalize * roundingFactor;

  if (roundingFactor < 1) {
    roundingFactor = floatInvert(roundingFactor);
    [normalize, denormalize] = [denormalize, normalize];
  }

  const normalizedValue = normalize(value);
  const epsilon = 2 ** (Math.log2(Math.abs(normalizedValue)) - 50);
  const signedEpsilon = normalizedValue < 0 ? -epsilon : epsilon;

  let result: number;
  switch (roundingMethod) {
    case 'HALF-UP':
      result = pythonRound(normalizedValue + signedEpsilon);
      break;
    case 'HALF-EVEN': {
      const integral = Math.floor(normalizedValue);
      const remainder = Math.abs(normalizedValue - integral);
      const isHalf = Math.abs(0.5 - remainder) < epsilon;
      result = isHalf
        ? integral + (Math.abs(integral % 2) === 1 ? 1 : 0)
        : pythonRound(normalizedValue);
      break;
    }
    case 'HALF-DOWN':
      result = pythonRound(normalizedValue - signedEpsilon);
      break;
    case 'UP':
      result = Math.trunc(normalizedValue + (normalizedValue < 0 ? -(1 - epsilon) : 1 - epsilon));
      break;
    case 'DOWN':
      result = Math.trunc(normalizedValue + signedEpsilon);
      break;
    default:
      throw new Error(`unknown rounding method: ${String(roundingMethod)}`);
  }
  return denormalize(result);
}

/** Round a penalty rate to the 2-decimal precision of its ORM field. */
export function roundRate(rate: number): number {
  return floatRound(rate, RATE_DECIMAL_DIGITS, 'HALF-UP');
}

export interface NumberFormatOptions {
  /** Insert thousands separators (Odoo's `grouping=True`, the default). */
  grouping?: boolean;
  decimalSeparator?: string;
  thousandsSeparator?: string;
  /** Odoo's `formatLang` defaults to `HALF-EVEN`. */
  roundingMethod?: RoundingMethod;
}

/**
 * Format a number with a fixed number of decimals.
 *
 * Mirrors the numeric part of `formatLang` (`odoo/tools/misc.py:1311-1381`)
 * for the `decimals` rounding unit: round with `float_round`, render with the
 * given number of decimals, then apply language grouping. The `res.lang`
 * lookup, translations and non-decimal rounding units are not modelled; the
 * separators default to en_US (`1,234.50`).
 */
export function formatLangNumber(
  value: number,
  digits: number,
  options: NumberFormatOptions = {},
): string {
  const {
    grouping = true,
    decimalSeparator = '.',
    thousandsSeparator = ',',
    roundingMethod = 'HALF-EVEN',
  } = options;
  const rounded = floatRound(value, digits, roundingMethod);
  const fixed = Math.abs(rounded).toFixed(digits);
  const [integerPart, fractionPart] = fixed.split('.');
  const grouped = grouping
    ? integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSeparator)
    : integerPart;
  const sign = rounded < 0 ? '-' : '';
  return fractionPart === undefined
    ? `${sign}${grouped}`
    : `${sign}${grouped}${decimalSeparator}${fractionPart}`;
}

/**
 * Format a penalty rate the way the note and warning do.
 *
 * Mirrors the two `formatLang(self.env, rate, digits=0 if rate.is_integer()
 * else 2)` calls (`l10n_fr_pdp_penalty_rate/models/account_move.py:47,68`).
 * The rate is first rounded to its field precision (`digits=(16, 2)`), then
 * rendered without decimals when it is integral (`10`) or with two otherwise
 * (`12.40`).
 */
export function formatPenaltyRate(rate: number, options: NumberFormatOptions = {}): string {
  const storedRate = roundRate(rate);
  const digits = Number.isInteger(storedRate) ? 0 : RATE_DECIMAL_DIGITS;
  return formatLangNumber(storedRate, digits, options);
}
