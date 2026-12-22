// Pure port of negative-line discount redistribution.
// Source: odoo-old/addons/l10n_in_edi/models/account_move.py:564-627
// (Odoo 20 @ 67611077d3ee).
import { floatCompare } from '@odoo/pkg-currency/float-round';

import { roundValue } from './rounding';
import type { EdiInvoiceJson, EdiItem } from './types';

type EdiAmountKey =
  | 'AssAmt'
  | 'IgstAmt'
  | 'CgstAmt'
  | 'SgstAmt'
  | 'CesAmt'
  | 'CesNonAdvlAmt'
  | 'StateCesAmt'
  | 'StateCesNonAdvlAmt'
  | 'OthChrg'
  | 'TotItemVal';

const AMOUNT_KEYS: readonly EdiAmountKey[] = [
  'AssAmt',
  'IgstAmt',
  'CgstAmt',
  'SgstAmt',
  'CesAmt',
  'CesNonAdvlAmt',
  'StateCesAmt',
  'StateCesNonAdvlAmt',
  'OthChrg',
  'TotItemVal',
];

export interface NegativeLinesOptions {
  /** `move.currency_id.rounding` for the over-discount comparison. */
  readonly currencyRounding: number;
  /** Odoo posts a chatter message when it rewrites negative lines. */
  readonly onMessage?: (message: string) => void;
}

/** Group key: HSN code and GST rate ("%s-%s" % (HsnCd, GstRt)). */
function discountGroupKey(item: EdiItem): string {
  return `${item.HsnCd}-${item.GstRt}`;
}

/**
 * Apply one discount line to one positive line. Returns false when the
 * discount exceeds the line; the remaining discount stays on the discount
 * line for the next positive line.
 */
function putDiscountOn(discountLine: EdiItem, otherLine: EdiItem, rounding: number): boolean {
  const discount = -discountLine.AssAmt;
  const discountToAllow = otherLine.AssAmt;
  if (floatCompare(discountToAllow, discount, { precisionRounding: rounding }) < 0) {
    for (const key of AMOUNT_KEYS) {
      discountLine[key] = roundValue(discountLine[key] + otherLine[key]);
    }
    otherLine.Discount = roundValue(otherLine.Discount + discountToAllow);
    for (const key of AMOUNT_KEYS) otherLine[key] = 0.0;
    return false;
  }
  otherLine.Discount = roundValue(otherLine.Discount + discount);
  for (const key of AMOUNT_KEYS) {
    otherLine[key] = roundValue(otherLine[key] + discountLine[key]);
  }
  return true;
}

/**
 * `_l10n_in_edi_generate_invoice_json_managing_negative_lines`
 * (account_move.py:564-627): negative item lines are folded into positive
 * lines with the same HSN code and GST rate, largest taxable amount first,
 * as an increased discount. A fully absorbed discount line disappears; a
 * partially absorbed one is updated and retried on the next line.
 *
 * Odoo mutates the payload in place; this does the same and returns it.
 * Python sorts stably with `reverse=True` and removes list entries by
 * equality; the port keeps the stable order and removes by identity (equal
 * duplicate entries are the only difference).
 */
export function manageNegativeLines(
  payload: EdiInvoiceJson,
  options: NegativeLinesOptions,
): EdiInvoiceJson {
  const discountLines: EdiItem[] = [];
  for (const item of [...payload.ItemList]) {
    if (item.AssAmt < 0) {
      discountLines.push(item);
      payload.ItemList.splice(payload.ItemList.indexOf(item), 1);
    }
  }
  if (discountLines.length === 0) return payload;
  options.onMessage?.(
    'Negative lines will be decreased from positive invoice lines having the same taxes and HSN code',
  );

  const grouped = new Map<string, EdiItem[]>();
  for (const line of [...payload.ItemList].sort((a, b) => b.AssAmt - a.AssAmt)) {
    const key = discountGroupKey(line);
    const lines = grouped.get(key) ?? [];
    lines.push(line);
    grouped.set(key, lines);
  }

  for (const discountLine of discountLines) {
    for (const applyDiscountOn of grouped.get(discountGroupKey(discountLine)) ?? []) {
      if (putDiscountOn(discountLine, applyDiscountOn, options.currencyRounding)) break;
    }
  }
  return payload;
}
