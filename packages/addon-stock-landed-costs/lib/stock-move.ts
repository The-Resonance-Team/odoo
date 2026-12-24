// Pure ports of the stock_landed_costs extension of stock.move.
// Source: odoo-old/addons/stock_landed_costs/models/stock_move.py (pinned
// 67611077d3ee):
//   _get_landed_cost        :7-10
//   _get_value_from_std_price :12-27
//   _get_value_from_extra   :28-54
// The ORM read group, _get_valued_qty, _set_value and the translations stay
// in the caller.

/** One stock.valuation.adjustment.lines row as _get_landed_cost reads it. */
export interface LandedCostAdjustment {
  readonly moveId: bigint;
  readonly costId: bigint;
  /** cost_id.state. */
  readonly costState: string;
  readonly additionalLandedCost: number;
}

/**
 * `_get_landed_cost` (:7-10): the adjustment lines of done landed costs,
 * grouped by stock move. The source uses a read group; the order inside a
 * group is the input order.
 */
export function groupLandedCostsByMove(
  lines: readonly LandedCostAdjustment[],
): Map<bigint, LandedCostAdjustment[]> {
  const grouped = new Map<bigint, LandedCostAdjustment[]>();
  for (const line of lines) {
    if (line.costState !== 'done') continue;
    const group = grouped.get(line.moveId);
    if (group) group.push(line);
    else grouped.set(line.moveId, [line]);
  }
  return grouped;
}

export interface StdPriceLandedCost {
  readonly costId: bigint;
  readonly additionalLandedCost: number;
}

export interface StdPriceValueInput {
  /** The move value the super computed. */
  readonly value: number;
  /** move._get_valued_qty(). */
  readonly valuedQty: number;
  /** The quantity argument. */
  readonly quantity: number;
  /** The std_price argument, tested for truthiness (False by default). */
  readonly stdPrice: boolean;
  /** product_id.cost_method. */
  readonly costMethod: string;
  /** The landed_cost_in_progress context id, or null when absent. */
  readonly validatingCostId: bigint | null;
  /** This move's landed costs (groupLandedCostsByMove().get(move)). */
  readonly landedCosts: readonly StdPriceLandedCost[];
}

/**
 * `_get_value_from_std_price` (:12-27) landed cost part: while a landed cost
 * is being validated, without a forced standard price, for a FIFO or
 * average-cost product, the value is the move's base value minus the landed
 * costs already applied by *other* landed costs, prorated to the quantity.
 * Returns null when Odoo keeps the super value.
 */
export function computeStdPriceValueWithLandedCosts(input: StdPriceValueInput): number | null {
  if (input.validatingCostId === null || input.stdPrice) return null;
  if (input.costMethod !== 'fifo' && input.costMethod !== 'average') return null;
  if (!input.valuedQty) return null;
  const applied = input.landedCosts
    .filter((landedCost) => landedCost.costId !== input.validatingCostId)
    .reduce((sum, landedCost) => sum + landedCost.additionalLandedCost, 0);
  return ((input.value - applied) / input.valuedQty) * input.quantity;
}

/** One landed cost as _get_value_from_extra describes it. */
export interface ExtraLandedCost {
  readonly costId: bigint;
  readonly additionalLandedCost: number;
  /** vendor_bill_id.display_name, or null without a vendor bill. */
  readonly vendorBillDisplayName: string | null;
  /** landed_cost.display_name. */
  readonly landedCostDisplayName: string;
}

/**
 * The translated message builders of _get_value_from_extra (:39-48). The
 * source calls env._; the caller supplies the translation.
 */
export interface LandedCostDescriptionTemplates {
  readonly withVendorBill: (values: {
    readonly value: string;
    readonly vendorBill: string;
    readonly landedCost: string;
  }) => string;
  readonly withoutVendorBill: (values: {
    readonly value: string;
    readonly landedCost: string;
  }) => string;
  readonly header: (landedCosts: string) => string;
}

export interface ValueFromExtraInput {
  /** The 'value' of the super accounting data. */
  readonly value: number;
  /** The 'description' of the super accounting data. */
  readonly description: string;
  readonly landedCosts: readonly ExtraLandedCost[];
  /** company_currency_id.format. */
  readonly formatValue: (value: number) => string;
  readonly templates: LandedCostDescriptionTemplates;
}

/**
 * `_get_value_from_extra` (:28-54) landed cost part: adds every landed cost
 * to the value and appends one description per landed cost (naming the vendor
 * bill when there is one), under a header, to the super description.
 */
export function computeValueFromExtra(input: ValueFromExtraInput): {
  readonly value: number;
  readonly description: string;
} {
  if (!input.landedCosts.length) {
    return { value: input.value, description: input.description };
  }
  let value = input.value;
  const descriptions: string[] = [];
  for (const landedCost of input.landedCosts) {
    value += landedCost.additionalLandedCost;
    const formatted = input.formatValue(landedCost.additionalLandedCost);
    descriptions.push(
      landedCost.vendorBillDisplayName
        ? input.templates.withVendorBill({
            value: formatted,
            vendorBill: landedCost.vendorBillDisplayName,
            landedCost: landedCost.landedCostDisplayName,
          })
        : input.templates.withoutVendorBill({
            value: formatted,
            landedCost: landedCost.landedCostDisplayName,
          }),
    );
  }
  const description = input.templates.header(descriptions.join('\n'));
  return {
    value,
    description: input.description ? `${input.description}\n${description}` : description,
  };
}
