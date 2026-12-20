// Odoo float helpers used by l10n_in (odoo/tools/float_utils.py:72-155,
// 170-197 and 369-397), ported without the decimal-repr serialization part.

export type RoundingMethod = 'HALF-UP' | 'HALF-EVEN' | 'HALF-DOWN' | 'UP' | 'DOWN';

/** Python's round() for floats: nearest integer, ties to even. */
function pyRound(value: number): number {
  const floor = Math.floor(value);
  const diff = value - floor;
  if (diff < 0.5) return floor;
  if (diff > 0.5) return floor + 1;
  return Math.floor(floor) % 2 === 0 ? floor : floor + 1;
}

/**
 * `float_round` (float_utils.py:72-155): normalize by the rounding factor,
 * nudge by an ulp-scaled epsilon to fix IEEE-754 ties, round, denormalize.
 * Exactly one of precisionDigits/precisionRounding must be given.
 */
export function floatRound(
  value: number,
  options: {
    readonly precisionDigits?: number;
    readonly precisionRounding?: number;
    readonly roundingMethod?: RoundingMethod;
  },
): number {
  let roundingFactor = options.precisionRounding ?? 10 ** -(options.precisionDigits ?? 0);
  if (roundingFactor === 0 || value === 0) return 0.0;

  let normalize = (val: number): number => val / roundingFactor;
  let denormalize = (val: number): number => val * roundingFactor;
  if (roundingFactor < 1) {
    roundingFactor = 1 / roundingFactor;
    [normalize, denormalize] = [denormalize, normalize];
  }

  const normalized = normalize(value);
  if (normalized === 0) return 0.0;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  const sign = Math.sign(normalized);
  const method = options.roundingMethod ?? 'HALF-UP';

  let result: number;
  switch (method) {
    case 'HALF-UP':
      result = pyRound(normalized + sign * epsilon);
      break;
    case 'HALF-EVEN': {
      const integral = Math.floor(normalized);
      const remainder = Math.abs(normalized - integral);
      const isHalf = Math.abs(0.5 - remainder) < epsilon;
      result = isHalf ? integral + (((integral % 2) + 2) % 2) : pyRound(normalized);
      break;
    }
    case 'HALF-DOWN':
      result = pyRound(normalized - sign * epsilon);
      break;
    case 'UP':
      result = Math.trunc(normalized + sign * (1 - epsilon));
      break;
    case 'DOWN':
      result = Math.trunc(normalized + sign * epsilon);
      break;
  }
  return denormalize(result);
}

/** `json_float_round` (float_utils.py:369-397): HALF-UP at the given digits. */
export function jsonFloatRound(value: number, precisionDigits = 2): number {
  return floatRound(value, { precisionDigits, roundingMethod: 'HALF-UP' });
}

/** `float_is_zero` (float_utils.py:170-197): zero when the rounded value is below the epsilon. */
export function floatIsZero(value: number, precisionRounding: number): boolean {
  return value === 0.0 || Math.abs(floatRound(value, { precisionRounding })) < precisionRounding;
}
