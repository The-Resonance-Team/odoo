/**
 * Taiwanese bimonthly invoice period of the ECPay POS bridge.
 *
 * l10n_tw_edi_ecpay_pos/models/pos_order.py:75-99
 * `_l10n_tw_edi_set_invoice_month`.
 */

import { parseOdooDateTime } from './time';

/**
 * pos_order.py:75-99: Minguo year (Western year - 1911) and the two-month
 * period containing the date: an even month closes the period with the
 * previous month, an odd month opens the next one. Parsing is
 * `datetime.strptime`; the docstring example 2026-05 is "115年5-6月" and the
 * Odoo test vectors are covered by the tests.
 */
export function invoiceMonth(createDate: string): string {
  const date = parseOdooDateTime(createDate);
  const year = date.year - 1911;
  if (date.month % 2 === 0) {
    return `${year}年${date.month - 1}-${date.month}月`;
  }
  return `${year}年${date.month}-${date.month + 1}月`;
}
