// Pure ports of the Odoo 20 stock_account stock.lot valuation computes.
// Source: odoo-old/addons/stock_account/models/stock_lot.py (pinned 20.0).
//   _compute_value         :24-64
//   _update_standard_price :83-97
//   _change_standard_price :99-128

export type LotCostMethod = 'standard' | 'average' | 'fifo';

export interface LotValueInput {
  /** lot.lot_valuated (related to product_id.lot_valuated). */
  readonly lotValuated: boolean;
  readonly costMethod: LotCostMethod;
  /** lot.product_qty in the valuation context. */
  readonly qtyValued: number;
  /** lot.product_qty with warehouse_id=False. */
  readonly qtyAvailable: number;
  readonly standardPrice: number;
  /** _run_avco(...)[1][product.id], the AVCO value of the lot. */
  readonly avcoValue?: number;
  /** _run_fifo(...)[1].get(product.id, 0), the FIFO value of the lot. */
  readonly fifoValue?: number;
  /** Currency conversion to the company currency; 1 when it is the same currency. */
  readonly currencyFactor?: number;
}

export interface LotValue {
  readonly totalValue: number;
  readonly avgCost: number;
}

/**
 * _compute_value (stock_lot.py:24-64): the lot's total value from its cost
 * method and its average cost. A non-valuated lot or a zero quantity
 * contributes nothing. A standard-cost lot (or one with no available
 * quantity) is valued at its own standard price; average and FIFO scale the
 * product-level run by the lot's share of the available quantity.
 */
export function computeLotValue(input: LotValueInput): LotValue {
  if (!input.lotValuated || input.qtyValued === 0) return { totalValue: 0, avgCost: 0 };

  const currencyFactor = input.currencyFactor ?? 1;
  let totalValue: number;
  if (input.costMethod === 'standard' || input.qtyAvailable === 0) {
    totalValue = input.standardPrice * input.qtyValued;
  } else if (input.costMethod === 'average') {
    totalValue = ((input.avcoValue ?? 0) * input.qtyValued) / input.qtyAvailable;
  } else {
    totalValue = ((input.fifoValue ?? 0) * input.qtyValued) / input.qtyAvailable;
  }
  totalValue *= currencyFactor;

  return { totalValue, avgCost: totalValue / input.qtyValued };
}

export interface LotStandardPriceUpdateInput {
  readonly lotValuated: boolean;
  readonly costMethod: LotCostMethod;
  readonly productStandardPrice: number;
  readonly lotStandardPrice: number;
  /** _run_avco(...)[0][product.id]. */
  readonly avcoValue?: number;
  /** _run_fifo(...)[0].get(product.id, lot.standard_price). */
  readonly fifoValue?: number;
}

/**
 * _update_standard_price (stock_lot.py:83-97): a standard-cost lot only
 * inherits the product price when it has none; an average lot takes the AVCO
 * unit cost and a FIFO lot the FIFO unit cost, keeping its current price when
 * the run has no entry. A non-valuated lot keeps its price.
 */
export function computeLotStandardPriceUpdate(input: LotStandardPriceUpdateInput): number {
  if (!input.lotValuated) return input.lotStandardPrice;
  if (input.costMethod === 'standard') {
    return input.lotStandardPrice || input.productStandardPrice;
  }
  if (input.costMethod === 'average') {
    return input.avcoValue ?? input.lotStandardPrice;
  }
  return input.fifoValue ?? input.lotStandardPrice;
}

export interface LotCostUpdateInput {
  readonly costMethod: LotCostMethod;
  readonly oldPrice: number;
  readonly newPrice: number;
  readonly quantity: number;
  readonly lotName: string;
  readonly userName: string;
}

export interface LotCostUpdate {
  readonly quantity: number;
  readonly oldCost: number;
  readonly newCost: number;
  readonly oldValue: number;
  readonly newValue: number;
  readonly value: number;
  readonly description: string;
}

/**
 * _change_standard_price (stock_lot.py:99-128): the product.value row a lot
 * cost change creates. Only an average-cost lot whose price actually changed
 * produces a row; the description uses unit costs, the stored values use the
 * lot quantity.
 */
export function buildLotCostUpdate(input: LotCostUpdateInput): LotCostUpdate | null {
  if (input.costMethod !== 'average' || input.newPrice === input.oldPrice) return null;

  const oldValue = input.oldPrice * input.quantity;
  const newValue = input.newPrice * input.quantity;
  return {
    quantity: input.quantity,
    oldCost: input.oldPrice,
    newCost: input.newPrice,
    oldValue,
    newValue,
    value: input.newPrice,
    description: `${input.lotName} cost update from ${input.oldPrice} to ${input.newPrice} for ${input.quantity} by ${input.userName}`,
  };
}
