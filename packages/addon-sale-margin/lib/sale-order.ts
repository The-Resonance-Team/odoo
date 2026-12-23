// sale.order margin compute and extra total fields
// (odoo-old/addons/sale_margin/models/sale_order.py:9-48).
//
// The stored Monetary/Float fields and the read_group branch of
// _compute_margin (:20-31) stay in the caller; the in-memory branch
// (:16-19) and the total-field append (:33-48) are pure.

import { pythonSum } from '@odoo/pkg-tax/python-sum';

/** The fields the addon adds to sale.order (:9-12). */
export const SALE_ORDER_MARGIN_FIELDS = ['margin', 'margin_percent'] as const;

export interface OrderMarginValues {
  readonly margin: number;
  readonly marginPercent: number;
}

/**
 * _compute_margin (:16-19): the sum of the line margins and that sum over
 * amount_untaxed. Python's `amount_untaxed and margin / amount_untaxed`
 * returns amount_untaxed itself when it is zero. The sum is CPython 3.12's
 * compensated sum, like `sum()`.
 */
export function computeOrderMargin(
  lineMargins: readonly number[],
  amountUntaxed: number,
): OrderMarginValues {
  const margin = pythonSum(lineMargins);
  return {
    margin,
    marginPercent: amountUntaxed === 0 ? amountUntaxed : margin / amountUntaxed,
  };
}

/**
 * Python's `'%.0f' % value`: the exact binary value rounded half to even
 * (C printf), with nan/inf spelled like Python and a negative zero kept.
 * Number#toFixed rounds ties away from zero, which differs at exact halves.
 */
export function formatPythonFixed0(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (!Number.isFinite(value)) return value > 0 ? 'inf' : '-inf';
  const floor = Math.floor(value);
  const fraction = value - floor;
  let rounded: number;
  if (fraction < 0.5) rounded = floor;
  else if (fraction > 0.5) rounded = floor + 1;
  else rounded = floor % 2 === 0 ? floor : floor + 1;
  if (rounded === 0 && (value < 0 || Object.is(value, -0))) return '-0';
  return String(rounded);
}

/** The translated label of the total-field line, without the translation: Margin (35%). */
export function marginTotalFieldLabel(marginPercent: number): string {
  return `Margin (${formatPythonFixed0(marginPercent * 100)}%)`;
}

export interface ExtraTotalFieldLine {
  readonly label: string;
  readonly value: number;
}

export interface ExtraTotalFieldGroup {
  readonly name?: string;
  readonly lines: readonly ExtraTotalFieldLine[];
  readonly [key: string]: unknown;
}

/**
 * _compute_extra_total_fields (:33-48): when the margin is non-zero, every
 * group named "basic" gets the margin line (label from margin_percent * 100,
 * value margin); otherwise the groups are unchanged. Python truthiness: NaN is
 * non-zero.
 */
export function appendMarginExtraTotalField(
  groups: readonly ExtraTotalFieldGroup[],
  margin: number,
  marginPercent: number,
): ExtraTotalFieldGroup[] {
  if (margin === 0) return [...groups];
  return groups.map((group) =>
    group.name === 'basic'
      ? {
          ...group,
          lines: [...group.lines, { label: marginTotalFieldLabel(marginPercent), value: margin }],
        }
      : group,
  );
}
