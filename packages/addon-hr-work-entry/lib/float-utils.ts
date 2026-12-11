// Odoo float_compare at a number of decimal digits.
// Source: odoo-old/odoo/tools/float_utils.py:170-260, used by
// hr_work_entry/models/hr_time_rule.py:1019,1061 (pinned 67611077d3ee).
// pkg-currency already ports float_compare behind compareCurrencyAmounts,
// which rounds both sides at the given rounding.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

/** float_compare(left, right, precision_digits). */
export function floatCompareAtDigits(left: number, right: number, digits = 5): -1 | 0 | 1 {
  const result = compareCurrencyAmounts(left, right, 10 ** -digits);
  return result < 0 ? -1 : result > 0 ? 1 : 0;
}
