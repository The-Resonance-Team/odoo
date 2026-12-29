// Pure ports of Odoo 20 stock.move bridges in mrp_subcontracting_purchase.
// Source: odoo-old/addons/mrp_subcontracting_purchase/models/stock_move.py
//   _is_purchase_return            :10-12
//   _get_value_from_account_move   :14-42
// super() valuation and the translated description stay with the caller.

import type { CostMethod } from '@odoo/addon-stock-account';
import type { ValuationPart } from '@odoo/addon-purchase-stock';
import type { SubcontractReceipt } from './subcontract-receipts';

/** _is_purchase_return (stock_move.py:10-12): subcontract returns are purchase returns. */
export function isPurchaseReturnWithSubcontractReturn(
  superResult: boolean,
  isSubcontractReturn: boolean,
): boolean {
  return superResult || isSubcontractReturn;
}

export interface SubcontractValuationDescriptionInput {
  readonly value: number;
  readonly quantity: number;
  /** product_id.uom_id.name. */
  readonly unitName: string;
  /** production_id.display_name. */
  readonly productionDisplayName: string;
}

export interface SubcontractExtraCostValuationInput {
  /** super()._get_value_from_account_move(quantity). */
  readonly superValuation: ValuationPart;
  /** self.production_id is set. */
  readonly hasProduction: boolean;
  /** selectLastSubcontractDoneReceipt(self.move_dest_ids). */
  readonly lastReceipt: SubcontractReceipt | null;
  /** last_receipt.with_context(valuation_without_extra=True)._get_value_from_account_move(quantity). */
  readonly billValuation: ValuationPart;
  /** last_receipt._get_value_from_quotation(quantity - bill_data['quantity']). */
  readonly quotationValuation: ValuationPart;
  /** self.production_id.extra_cost. */
  readonly oldExtraCost: number;
  readonly quantity: number;
  /** self.product_id.cost_method. */
  readonly costMethod: CostMethod;
  readonly standardPrice: number;
  /** product_id.uom_id.name. */
  readonly unitName?: string;
  /** production_id.display_name. */
  readonly productionDisplayName?: string;
  /** Caller-translated description builder, omitted when not needed. */
  readonly describe?: ((input: SubcontractValuationDescriptionInput) => string) | null;
}

/**
 * _get_value_from_account_move (stock_move.py:14-42): replace the production
 * valuation with only the subcontracting cost difference between the bill plus
 * quotation and the production's recorded extra cost; a standard-cost product
 * adds its standard price and takes the full valued quantity.
 */
export function computeSubcontractExtraCostValuation(
  input: SubcontractExtraCostValuationInput,
): ValuationPart {
  if (!input.hasProduction || input.lastReceipt === null) return input.superValuation;
  const bill = input.billValuation;
  const quotation = input.quotationValuation;
  if (bill.value === 0 && quotation.value === 0) return input.superValuation;

  const newExtraCost = (bill.value + quotation.value) / input.quantity;
  let value = (newExtraCost - input.oldExtraCost) * input.quantity;
  let valuedQuantity = 0;
  if (input.costMethod === 'standard') {
    value += input.standardPrice * input.quantity;
    valuedQuantity = input.quantity;
  }
  const result: ValuationPart = { value, quantity: valuedQuantity };
  if (input.describe) {
    return {
      ...result,
      description: input.describe({
        value,
        quantity: input.quantity,
        unitName: input.unitName ?? '',
        productionDisplayName: input.productionDisplayName ?? '',
      }),
    };
  }
  return result;
}
