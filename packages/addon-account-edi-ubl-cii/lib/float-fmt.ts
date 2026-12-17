// Pure port of the UBL/CII float formatting of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py
//   FloatFmt                          :150-186
//   AccountEdiCommon.format_float     :219-222
// and odoo-old/odoo/tools/float_utils.py:313-329 (float_repr).

import { floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';

/**
 * float_repr (float_utils.py:313-329): a fixed number of decimals, with a
 * value that is zero at that precision normalized to 0 first.
 */
export function floatRepr(value: number, precisionDigits: number): string {
  const normalized = floatIsZero(value, { precisionDigits }) ? 0 : value;
  return normalized.toFixed(precisionDigits);
}

/**
 * FloatFmt (account_edi_common.py:150-186): a float carrying the number of
 * decimals used when it is rendered. With a maximum precision, the value is
 * rounded to it and trailing zeros are dropped, but never below the minimum.
 * An invalid precision renders `<FloatFmt()>`.
 */
export class FloatFmt {
  readonly value: number;
  readonly minDp: number;
  readonly maxDp: number | null;

  constructor(value: number, minDp = 2, maxDp: number | null = null) {
    this.value = value;
    this.minDp = minDp;
    this.maxDp = maxDp;
  }

  toString(): string {
    if (!Number.isInteger(this.minDp) || (this.maxDp !== null && !Number.isInteger(this.maxDp))) {
      return '<FloatFmt()>';
    }
    // Rounding with max_dp ensures the best representation with that many
    // decimal places: 0.499 with max 2 is 0.50, not 0.49.
    const selfFloat = floatRound(this.value, { precisionDigits: this.maxDp ?? this.minDp });
    if (this.maxDp === null) {
      return floatRepr(selfFloat, this.minDp);
    }
    const amountMaxDp = floatRepr(selfFloat, this.maxDp);
    const trailingZeros = amountMaxDp.length - amountMaxDp.replace(/0+$/, '').length;
    return floatRepr(selfFloat, Math.max(this.maxDp - trailingZeros, this.minDp));
  }

  toJSON(): string {
    return this.toString();
  }

  valueOf(): number {
    return this.value;
  }
}

/**
 * format_float (account_edi_common.py:219-222): null stays null, otherwise
 * the amount is rounded to the precision and rendered with it.
 */
export function formatFloat(
  amount: number | null | undefined,
  precisionDigits: number,
): string | null {
  if (amount === null || amount === undefined) {
    return null;
  }
  return floatRepr(floatRound(amount, { precisionDigits }), precisionDigits);
}
