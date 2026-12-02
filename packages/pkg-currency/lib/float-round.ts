// Pure port of Odoo 20 `odoo/tools/float_utils.py` (float_round, float_is_zero,
// float_compare). No Decimal arithmetic and no ORM/database access.
// Source: odoo-old/odoo/tools/float_utils.py:21-53,72-153,170-260.

export type RoundingMethod = 'UP' | 'DOWN' | 'HALF-UP' | 'HALF-DOWN' | 'HALF-EVEN';

export interface Precision {
  readonly precisionDigits?: number;
  readonly precisionRounding?: number;
}

/**
 * The exceptions Python's `float_round` raises on non-finite or out-of-range values: `ValueError`
 * (`round`, `math.floor`, `math.trunc` of nan, and `math.log2(0)`) and `OverflowError` (the same calls on
 * infinity). They are typed, not messages, so callers can report them as errors of their own.
 */
export class FloatRoundError extends Error {
  readonly code: 'value_error' | 'overflow_error';

  constructor(code: 'value_error' | 'overflow_error', message: string) {
    super(message);
    this.name = 'FloatRoundError';
    this.code = code;
  }
}

/** The check Python makes when `round`, `math.floor` or `math.trunc` turns a float into an int. */
export function assertConvertibleToInt(value: number): void {
  if (Number.isNaN(value)) {
    throw new FloatRoundError('value_error', 'cannot convert float NaN to integer');
  }
  if (!Number.isFinite(value)) {
    throw new FloatRoundError('overflow_error', 'cannot convert float infinity to integer');
  }
}

// Odoo's math.copysign: magnitude with the sign bit of `signSource`.
function copysign(magnitude: number, signSource: number): number {
  const negative = signSource < 0 || (signSource === 0 && 1 / signSource === -Infinity);
  return negative ? -Math.abs(magnitude) : Math.abs(magnitude);
}

// Python's built-in round(float): half-to-even on the exact binary value.
function pyRound(value: number): number {
  assertConvertibleToInt(value);
  const integral = Math.floor(value);
  const remainder = value - integral;
  if (remainder > 0.5) return integral + 1;
  if (remainder < 0.5) return integral;
  return integral % 2 === 0 ? integral : integral + 1;
}

// Python 2 compatibility shim `round()` at the top of float_utils.py.
function odooRound(value: number): number {
  const nearest = pyRound(value);
  if (pyRound(value + 1) - nearest !== 1) {
    return value + copysign(0.5, value);
  }
  return copysign(nearest, value);
}

// Python math.trunc returns an int: it cannot produce negative zero.
function pyTrunc(value: number): number {
  assertConvertibleToInt(value);
  const truncated = Math.trunc(value);
  return truncated === 0 ? 0 : truncated;
}

// Mirrors `_INVERTDICT`. decimal.precision.digits is an unbounded integer;
// values outside this table use float_invert's formula.
const invertTable = new Map<number, number>([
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
  const exact = invertTable.get(value);
  if (exact !== undefined) return exact;
  const [coefficient, exponentText] = value.toExponential(15).split('e');
  return Number(`${coefficient}e${-Number(exponentText)}`) / Number(coefficient) ** 2;
}

// Fail closed exactly as `_float_check_precision` does (AssertionError in Odoo).
function checkPrecision(options: Precision): number {
  const { precisionDigits, precisionRounding } = options;
  if (precisionRounding !== undefined && precisionDigits === undefined) {
    if (!(precisionRounding > 0)) {
      throw new Error(`precision_rounding must be positive, got ${precisionRounding}`);
    }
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

export interface RoundOptions extends Precision {
  readonly roundingMethod?: RoundingMethod;
}

// Normalize -> round -> de-normalize, with Odoo's ULP epsilon correction.
export function floatRound(value: number, options: RoundOptions = {}): number {
  let factor = checkPrecision(options);
  // Odoo returns before it inspects rounding_method when the value is zero.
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
  // `math.log2(0.0)` raises ValueError (a tiny value times the factor underflows to 0); nan and inf pass
  // here and raise in the conversion to int below, as in Python.
  if (scaled === 0) throw new FloatRoundError('value_error', 'math domain error');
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
      assertConvertibleToInt(scaled); // `math.floor`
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
      throw new Error(`unknown rounding method: ${method as string}`);
  }
  return denormalize(result);
}

export function floatIsZero(value: number, options: Precision = {}): boolean {
  const epsilon = checkPrecision(options);
  return value === 0 || Math.abs(floatRound(value, { precisionRounding: epsilon })) < epsilon;
}

export function floatCompare(left: number, right: number, options: Precision = {}): -1 | 0 | 1 {
  const factor = checkPrecision(options);
  if (left === right) return 0;
  const roundedLeft = floatRound(left, { precisionRounding: factor });
  const roundedRight = floatRound(right, { precisionRounding: factor });
  const delta = roundedLeft - roundedRight;
  if (floatIsZero(delta, { precisionRounding: factor })) return 0;
  return delta < 0 ? -1 : 1;
}
