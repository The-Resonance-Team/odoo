// Public entry point: pure UOM conversion and rounding. Implementation is private.
export type { Precision, RoundingMethod } from '@odoo/pkg-currency/float-round';
export { floatCompare, floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

export type { ConvertOptions, UnitOfMeasure } from './lib/conversion';
export {
  checkQty,
  compareProductUnit,
  computePrice,
  computeQuantity,
  deriveFactor,
  isZeroProductUnit,
  roundProductUnit,
} from './lib/conversion';
