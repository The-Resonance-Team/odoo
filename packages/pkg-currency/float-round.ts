// Public entry point: Odoo `float_round` and its comparison helpers. Implementation is private.
export type { FloatRoundErrorCode, Precision, RoundingMethod } from './lib/float-round';
export { FloatRoundError, floatCompare, floatIsZero, floatRound } from './lib/float-round';
