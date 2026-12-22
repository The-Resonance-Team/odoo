// Pure port of the wizard line and total computes.
// Sources: odoo-old/addons/l10n_in_boe/wizard/l10n_in_boe_wizard.py:83-130
// and odoo-old/odoo/tools/float_utils.py (float_round)
// (Odoo 20 @ 67611077d3ee).
import { floatRound } from '@odoo/pkg-currency/float-round';

import type { BoeLineValues, BoeLineValuesInput, BoeWizardTotals } from './types';

/**
 * `_compute_line_ids` (l10n_in_boe_wizard.py:90-130): the assessable value of
 * each stock move of the selected transfers.
 *
 * The unit price of a bill line is `price_subtotal / quantity` rounded to 2
 * digits when it has a quantity and a purchase line (93-96). For each stock
 * move, its purchase line's bill lines are averaged with that unit price, or
 * the purchase line price when a bill line has none, and rounded to 2 digits
 * (111-117); a move without bill lines uses the purchase line price. The
 * assessable value is `unit_price * quantity / rate`, or 0 without a rate
 * (122). Existing wizard lines are preserved per stock move id (98-104,124-125).
 *
 * Odoo assigns the result with `Command.clear()` then one `Command.create`
 * per line, and sets `tax_ids` with `Command.set`; the ORM commands are not
 * part of this value list.
 */
export function computeBoeLineValues(input: BoeLineValuesInput): BoeLineValues[] {
  const productUnitPrices = new Map<number, number>();
  for (const line of input.invoiceLines) {
    if (line.quantity && line.purchaseLineId !== null) {
      productUnitPrices.set(
        line.id,
        floatRound(line.priceSubtotal / line.quantity, { precisionDigits: 2 }),
      );
    }
  }

  const preservedData = new Map<number, { customDuty: number; taxIds: readonly number[] }>();
  for (const line of input.existingLines) {
    if (line.stockMoveId !== null) {
      preservedData.set(line.stockMoveId, {
        customDuty: line.customDuty,
        taxIds: line.taxIds,
      });
    }
  }

  const values: BoeLineValues[] = [];
  for (const move of input.pickingMoves) {
    // move._origin.id or move.id (110): a falsy origin id falls back.
    const moveId = move.originId ? move.originId : move.id;
    let unitPrice: number;
    if (move.purchaseInvoiceLineIds.length) {
      let total = 0;
      for (const invoiceLineId of move.purchaseInvoiceLineIds) {
        total += productUnitPrices.get(invoiceLineId) ?? move.purchaseUnitPrice;
      }
      unitPrice = floatRound(total / move.purchaseInvoiceLineIds.length, {
        precisionDigits: 2,
      });
    } else {
      unitPrice = move.purchaseUnitPrice;
    }
    const oldData = preservedData.get(moveId);
    values.push({
      stockMoveId: move.id,
      productId: move.productId,
      assessableValue: input.rate ? (unitPrice * move.quantity) / input.rate : 0,
      customDuty: oldData?.customDuty ?? 0.0,
      taxIds: oldData?.taxIds ?? [],
    });
  }
  return values;
}

/**
 * `_compute_amount` (l10n_in_boe_wizard.py:83-88): the custom duty and tax
 * sums over the lines, in line order, and their total. Odoo's `sum` starts at
 * 0, so no lines gives 0.
 */
export function wizardTotals(
  lines: readonly { readonly customDuty: number; readonly taxAmount: number }[],
): BoeWizardTotals {
  let totalCustomDuty = 0;
  let totalTax = 0;
  for (const line of lines) {
    totalCustomDuty += line.customDuty;
    totalTax += line.taxAmount;
  }
  return {
    totalCustomDuty,
    totalTax,
    totalAmount: totalCustomDuty + totalTax,
  };
}
