// Pure port of the value builders and checks of action_on_submit_boe.
// Sources: odoo-old/addons/l10n_in_boe/wizard/l10n_in_boe_wizard.py:138-241
// (Odoo 20 @ 67611077d3ee).

import type {
  BoeBillValues,
  BoeDutyProductInfo,
  BoeInvoiceLineValues,
  BoeLandedCostValues,
  BoeLineForSubmit,
  BoeShippingBillValues,
  BoeTaxGroups,
  BoeValuationAdjustmentLineValues,
  BoeValuationLineSource,
} from './types';

/**
 * The cost-method check of `action_on_submit_boe`
 * (l10n_in_boe_wizard.py:141-147): landed costs need FIFO or average costing.
 * Odoo raises this two-line UserError for the first other product method.
 */
export const LANDED_COST_COST_METHOD_ERROR =
  'You cannot apply landed costs on the chosen transfers\n' +
  'Landed costs can only be applied for products with FIFO or average costing method.';

/**
 * The `any(product.cost_method not in ('fifo', 'average') ...)` guard
 * (l10n_in_boe_wizard.py:141): the message for the first line whose product is
 * not FIFO or average costed, else null.
 */
export function checkCostMethods(
  lines: readonly { readonly productCostMethod: string | null }[],
): string | null {
  for (const line of lines) {
    if (line.productCostMethod !== 'fifo' && line.productCostMethod !== 'average') {
      return LANDED_COST_COST_METHOD_ERROR;
    }
  }
  return null;
}

/**
 * The `tax_groups` accumulation of `action_on_submit_boe`
 * (l10n_in_boe_wizard.py:152-158): lines with the same tax set share one
 * group whose amount is the sum of assessable value plus custom duty, and
 * the assessable total is summed separately. Odoo keys the dict by tax
 * recordset and keeps first-seen order; this keys by the sorted tax ids and
 * keeps the first-seen id list, matching a recordset's order for a
 * many2many that is always read in account.tax `_order`.
 */
export function groupBoeTaxes(lines: readonly BoeLineForSubmit[]): BoeTaxGroups {
  const groups = new Map<string, { taxIds: readonly number[]; amount: number }>();
  let totalAssessable = 0.0;
  for (const line of lines) {
    const key = [...line.taxIds].sort((a, b) => a - b).join(',');
    const group = groups.get(key);
    if (group) {
      group.amount = group.amount + line.assessableValue + line.customDuty;
    } else {
      groups.set(key, {
        taxIds: line.taxIds,
        // Odoo starts from 0.0, so the first amount is 0.0 + assessable + duty.
        amount: 0.0 + line.assessableValue + line.customDuty,
      });
    }
    totalAssessable += line.assessableValue;
  }
  return { groups: [...groups.values()], totalAssessable };
}

/**
 * The BOE bill invoice lines of `action_on_submit_boe`
 * (l10n_in_boe_wizard.py:160-183): one line per tax group with the grouped
 * amount, then, when the assessable total is non-zero, the negative
 * assessable-value deduction line. Odoo sets the group taxes with
 * `Command.set(tax_ids.ids)` and passes `tax_ids: False` on the deduction;
 * the empty array stands for False.
 */
export function buildBoeInvoiceLineValues(
  taxGroups: BoeTaxGroups,
  product: BoeDutyProductInfo,
): BoeInvoiceLineValues[] {
  const invoiceLines: BoeInvoiceLineValues[] = taxGroups.groups.map((group) => ({
    productId: product.productId,
    quantity: 1.0,
    accountId: product.accountId,
    priceUnit: group.amount,
    taxIds: group.taxIds,
    isLandedCostsLine: true,
  }));
  if (taxGroups.totalAssessable) {
    invoiceLines.push({
      productId: product.productId,
      name: `${product.productName} (Assessable Value Deduction)`,
      quantity: 1.0,
      accountId: product.accountId,
      priceUnit: -taxGroups.totalAssessable,
      taxIds: [],
      isLandedCostsLine: true,
    });
  }
  return invoiceLines;
}

/**
 * The shipping bill values written to the original bills
 * (l10n_in_boe_wizard.py:230-234): the number, date and port code.
 */
export function shippingBillValues(input: {
  readonly shippingBillNumber: string | null;
  readonly shippingBillDate: string | null;
  readonly shippingPortCodeId: number | null;
}): BoeShippingBillValues {
  return {
    l10nInShippingBillNumber: input.shippingBillNumber,
    l10nInShippingBillDate: input.shippingBillDate,
    l10nInShippingPortCodeId: input.shippingPortCodeId,
  };
}

/**
 * The `account.move` values of the BOE bill
 * (l10n_in_boe_wizard.py:185-196): a vendor bill dated the shipping bill date
 * or today (`fields.Date.context_today`, so the caller passes the user's
 * today), referenced by the shipping bill number, with the BOE invoice lines
 * and the shipping bill fields.
 */
export function buildBoeBillValues(input: {
  readonly shippingBillNumber: string | null;
  readonly shippingBillDate: string | null;
  readonly shippingPortCodeId: number | null;
  readonly invoiceLines: readonly BoeInvoiceLineValues[];
  readonly today: string;
}): BoeBillValues {
  const date = input.shippingBillDate || input.today;
  return {
    moveType: 'in_invoice',
    invoiceDate: date,
    date,
    ref: input.shippingBillNumber,
    invoiceLineIds: input.invoiceLines,
    ...shippingBillValues(input),
  };
}

/**
 * The `stock.landed.cost` values of the BOE
 * (l10n_in_boe_wizard.py:198-208): the BOE bill as vendor bill, the selected
 * transfers, and one cost line for the custom duty product whose split
 * method falls back to 'equal' and whose price is the custom duty total.
 * The sudo, create and cost-line read are ORM, out of scope.
 */
export function buildBoeLandedCostValues(input: {
  readonly vendorBillId: number;
  readonly pickingIds: readonly number[];
  readonly productId: number;
  readonly productName: string;
  readonly accountId: number;
  readonly splitMethod: string | null;
  readonly totalCustomDuty: number;
}): BoeLandedCostValues {
  return {
    vendorBillId: input.vendorBillId,
    pickingIds: input.pickingIds,
    costLines: [
      {
        productId: input.productId,
        name: input.productName,
        accountId: input.accountId,
        splitMethod: input.splitMethod || 'equal',
        priceUnit: input.totalCustomDuty,
      },
    ],
  };
}

/**
 * The `stock.valuation.adjustment.lines` values of `action_on_submit_boe`
 * (l10n_in_boe_wizard.py:210-228): one line per BOE line that has a stock
 * move and a non-zero custom duty, with the move quantity, the assessable
 * value as former cost and the custom duty as additional landed cost. Odoo
 * writes them only when the list is non-empty; an empty result means no write.
 */
export function buildValuationAdjustmentLines(
  lines: readonly BoeValuationLineSource[],
  ids: { readonly landedCostId: number; readonly costLineId: number },
): BoeValuationAdjustmentLineValues[] {
  const valuationLines: BoeValuationAdjustmentLineValues[] = [];
  for (const line of lines) {
    if (line.stockMoveId !== null && line.customDuty) {
      valuationLines.push({
        costId: ids.landedCostId,
        costLineId: ids.costLineId,
        moveId: line.stockMoveId,
        productId: line.productId,
        quantity: line.stockMoveQuantity,
        formerCost: line.assessableValue,
        additionalLandedCost: line.customDuty,
      });
    }
  }
  return valuationLines;
}
