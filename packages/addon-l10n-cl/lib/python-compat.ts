// Small Python-number compatibility helpers shared by the Chile ports.
//
// JavaScript and Python disagree on integer zero padding (`%06d`) and on
// round() (Python rounds half to even on the exact binary value, JavaScript
// rounds half away from zero). Both helpers reproduce the Python result.
import { floatRepr } from '@odoo/pkg-tax';

/** Python's `%0Nd` integer formatting: the sign counts in the width. */
export function pythonIntPad(value: number, width: number): string {
  const integer = Math.trunc(value);
  const sign = integer < 0 ? '-' : '';
  return sign + String(Math.abs(integer)).padStart(width - sign.length, '0');
}

/** Python's `round(value, digits)`, via the exact `%.*f` digits. */
export function pythonRound(value: number, digits: number): number {
  return Number(floatRepr(value, digits));
}
