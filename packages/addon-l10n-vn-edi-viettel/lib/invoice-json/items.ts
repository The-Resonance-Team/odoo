// Pure port of the SInvoice item block of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   _l10n_vn_edi_add_item_information :562-617
// (Odoo 20 @ 67611077d3ee).
// The invoice line recordset stays in the caller: each line is passed with its
// already computed amounts, first tax amount, currency rounding and whether it
// is a discount/downpayment line.

import { roundCurrency } from '@odoo/pkg-currency';

export interface InvoiceLineInput {
  /** `display_type`; only 'product', 'line_note' and 'discount' are sent. */
  readonly displayType: string;
  /** `line.label` (the product display name and description). */
  readonly label: string;
  readonly productCode: string | null;
  readonly uomName: string | null;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly priceSubtotal: number;
  readonly priceTotal: number;
  readonly discount: number;
  /** `line.tax_ids.mapped('amount')`; Odoo reads the first tax only. */
  readonly taxAmounts: readonly number[];
  /** `line.currency_id.rounding`. */
  readonly currencyRounding: number;
  readonly isDiscountLine?: boolean;
  readonly isDownpaymentLine?: boolean;
}

export interface ItemInformation {
  selection: number;
  itemName: string;
  itemCode?: string;
  unitName?: string;
  unitPrice?: number;
  quantity?: number;
  itemTotalAmountWithoutTax?: number;
  taxPercentage?: number;
  taxAmount?: number;
  discount?: number;
  itemTotalAmountAfterDiscount?: number;
  itemTotalAmountWithTax?: number;
  isIncreaseItem?: boolean;
  adjustmentTaxAmount?: number;
}

const SELECTION: Readonly<Record<string, number>> = {
  product: 1,
  line_note: 2,
  discount: 3,
};

/**
 * `textwrap.shorten`: collapse whitespace, then drop trailing words until the
 * placeholder fits. Width is counted in UTF-16 code units (Odoo counts code
 * points); Vietnamese text is unaffected.
 */
function shortenText(text: string, width: number, placeholder: string): string {
  const collapsed = text.split(/\s+/).filter(Boolean).join(' ');
  if (collapsed.length <= width) {
    return collapsed;
  }
  if (placeholder.length >= width) {
    return placeholder.slice(0, width);
  }
  const words = collapsed.split(' ');
  while (words.length && words.join(' ').length + placeholder.length > width) {
    words.pop();
  }
  return words.join(' ') + placeholder;
}

/**
 * _l10n_vn_edi_add_item_information (account_move.py:562-617): one entry per
 * product, note or discount line. Credit-note lines send the signed unit price
 * but unsigned totals; discount and downpayment lines are absolute and marked
 * non-increasing; note lines keep only their selection and name.
 */
export function itemInformation(
  lines: readonly InvoiceLineInput[],
  moveType: string,
): ItemInformation[] {
  const items: ItemInformation[] = [];
  for (const line of lines) {
    const selection = SELECTION[line.displayType];
    if (selection === undefined) {
      continue;
    }
    // For credit notes the unit price is sent negative (it reduces the
    // original invoice); the totals are not sign-flipped.
    const sign = moveType === 'out_invoice' ? 1 : -1;
    const itemName = shortenText(line.label.replace(/\n/g, ' '), 500, '...');
    const firstTax = line.taxAmounts[0];
    let item: ItemInformation = {
      itemCode: line.productCode || '',
      itemName,
      unitName: line.uomName || 'Units',
      unitPrice: roundCurrency(line.priceUnit * sign, line.currencyRounding),
      quantity: line.quantity,
      // This amount is without discount applied.
      itemTotalAmountWithoutTax: roundCurrency(
        line.priceUnit * line.quantity,
        line.currencyRounding,
      ),
      // In Vietnam a line always has only one tax; 0 or no tax means -2.
      taxPercentage: line.taxAmounts.length && firstTax ? firstTax : -2,
      taxAmount: roundCurrency(line.priceTotal - line.priceSubtotal, line.currencyRounding),
      discount: line.discount,
      itemTotalAmountAfterDiscount: line.priceSubtotal,
      itemTotalAmountWithTax: line.priceTotal,
      selection,
    };
    if (line.isDiscountLine || line.isDownpaymentLine) {
      item = {
        ...item,
        selection: SELECTION.discount!,
        isIncreaseItem: false,
        unitPrice: Math.abs(item.unitPrice!),
        quantity: Math.abs(item.quantity!),
        itemTotalAmountWithoutTax: Math.abs(item.itemTotalAmountWithoutTax!),
        itemTotalAmountAfterDiscount: Math.abs(item.itemTotalAmountAfterDiscount!),
        itemTotalAmountWithTax: Math.abs(item.itemTotalAmountWithTax!),
      };
    }
    if (moveType === 'out_refund') {
      item = {
        ...item,
        adjustmentTaxAmount: item.taxAmount,
        isIncreaseItem: false,
      };
    }
    if (line.displayType === 'line_note') {
      item = { selection: item.selection, itemName: item.itemName };
    }
    items.push(item);
  }
  return items;
}
