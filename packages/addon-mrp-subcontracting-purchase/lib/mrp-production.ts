// Pure ports of Odoo 20 mrp.production extra-cost bridge in
// mrp_subcontracting_purchase. Source:
// odoo-old/addons/mrp_subcontracting_purchase/models/mrp_production.py:18-74
// (_post_subcontract_extra_cost).
// The account.move create/post and the subcontract_extra_move_id write stay
// with the caller; fields.Date.context_today and the translated description
// are caller-resolved.

import { computeQuantity } from '@odoo/addon-uom';
import { isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

import { selectLastSubcontractDoneReceipt, type SubcontractReceipt } from './subcontract-receipts';

import type { CostMethod, ValuationMode } from '@odoo/addon-stock-account';
import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface ExtraCostReceipt extends SubcontractReceipt {
  /** receipt._get_value_from_account_move(qty)['value'], resolved by the caller. */
  readonly valueFromAccountMove: (qty: number) => number;
}

export interface ExtraCostFinishedMove {
  readonly id: bigint;
  readonly state: string;
  readonly productId: bigint;
  /** finished_move.uom_id. */
  readonly uom: UnitOfMeasure;
  readonly quantity: number;
  /** finished_move.product_id.uom_id. */
  readonly productUom: UnitOfMeasure;
  /** done subcontract receipts in finished_move.move_dest_ids. */
  readonly subcontractReceipts: readonly ExtraCostReceipt[];
}

/**
 * _post_subcontract_extra_cost (mrp_production.py:37-50): sum the billed extra
 * cost of the latest done subcontract receipt per done finished move of the
 * production's main product, rounded at the company currency. Zero means the
 * journal entry is skipped.
 */
export function computeSubcontractExtraCostAmount(input: {
  readonly productionProductId: bigint;
  readonly finishedMoves: readonly ExtraCostFinishedMove[];
  readonly currencyRounding: number;
}): number {
  let amount = 0;
  for (const move of input.finishedMoves) {
    if (move.state !== 'done' || move.productId !== input.productionProductId) continue;
    const receipt = selectLastSubcontractDoneReceipt(move.subcontractReceipts);
    if (receipt === null) continue;
    const qty = computeQuantity(move.uom, move.quantity, move.productUom, { round: false });
    amount += receipt.valueFromAccountMove(qty);
  }
  const rounded = roundCurrency(amount, input.currencyRounding);
  return isCurrencyZero(rounded, input.currencyRounding) ? 0 : rounded;
}

export interface SubcontractExtraCostLineValues {
  readonly name: string;
  readonly product_id: bigint;
  readonly account_id: bigint;
  readonly balance: number;
}

export interface SubcontractExtraCostPlan {
  readonly journal_id: bigint;
  readonly date: string;
  readonly ref: string;
  readonly move_type: 'entry';
  readonly line_ids: readonly [SubcontractExtraCostLineValues, SubcontractExtraCostLineValues];
}

export interface SubcontractExtraCostPlanInput {
  readonly hasExtraMove: boolean;
  /** production.product_id.cost_method. */
  readonly costMethod: CostMethod;
  /** production.product_id.valuation. */
  readonly valuation: ValuationMode;
  readonly hasProductionLocationValuationAccount: boolean;
  readonly hasStockValuationAccount: boolean;
  /** product_accounts['stock_journal'].id. */
  readonly journalId: bigint;
  /** production_location.valuation_account_id.id. */
  readonly productionLocationValuationAccountId: bigint;
  /** product_accounts['stock_valuation'].id. */
  readonly stockValuationAccountId: bigint;
  readonly productId: bigint;
  /** fields.Date.context_today(production), caller-resolved. */
  readonly date: string;
  /** "%(name)s - Subcontracting", caller-translated. */
  readonly description: string;
  /** computeSubcontractExtraCostAmount's result. */
  readonly amount: number;
}

/**
 * _post_subcontract_extra_cost (mrp_production.py:24-74): the eligibility
 * guards and the balanced two-line journal entry plan moving the billed
 * subcontracting charge out of stock valuation to the production valuation
 * account. Returns null when Odoo skips posting.
 */
export function planSubcontractExtraCost(
  input: SubcontractExtraCostPlanInput,
): SubcontractExtraCostPlan | null {
  if (input.hasExtraMove) return null;
  if (input.costMethod === 'standard') return null;
  if (input.valuation !== 'real_time' || !input.hasProductionLocationValuationAccount) return null;
  if (!input.hasStockValuationAccount) return null;
  if (input.amount === 0) return null;
  return {
    journal_id: input.journalId,
    date: input.date,
    ref: input.description,
    move_type: 'entry',
    line_ids: [
      {
        name: input.description,
        product_id: input.productId,
        account_id: input.productionLocationValuationAccountId,
        balance: input.amount,
      },
      {
        name: input.description,
        product_id: input.productId,
        account_id: input.stockValuationAccountId,
        balance: -input.amount,
      },
    ],
  };
}
