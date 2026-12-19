// The `compute_all(...)['total_included']` calls of event_product's ticket
// computes, through @odoo/pkg-tax (the port of account.tax.compute_all).
// Source: odoo-old/addons/event_product/models/event_event_ticket.py
// (pinned 67611077d3ee), lines 26, 33, 43 and 48.
// The company filter on the taxes, the currency choice and the product fields
// are the caller's.

import { computeAll } from '@odoo/pkg-tax';

import type { ComputeAllInput, GroupTaxInput, RoundingMethodInput, TaxInput } from '@odoo/pkg-tax';

/** The taxes of one line, already filtered on the event company. */
export type TicketTaxes = readonly (TaxInput | GroupTaxInput)[];

/** The product fields read by `code` taxes, as @odoo/pkg-tax reads them. */
export type ProductFormulaFields = ComputeAllInput['product'];

export interface TaxIncludedInput {
  readonly priceUnit: number;
  /** product.taxes_id filtered on the event company. */
  readonly taxes: TicketTaxes;
  /** res.currency.rounding of the line currency. */
  readonly currencyRounding: number;
  /** company.tax_calculation_rounding_method. */
  readonly roundingMethod: RoundingMethodInput;
  /** The product fields read by `code` taxes. */
  readonly product?: ProductFormulaFields;
}

/** compute_all(price_unit, currency, 1.0, product=product)['total_included']. */
export function computeTaxIncluded(input: TaxIncludedInput): number {
  const { totalIncluded } = computeAll({
    priceUnit: input.priceUnit,
    quantity: 1.0,
    taxes: input.taxes,
    precisionRounding: input.currencyRounding,
    roundingMethod: input.roundingMethod,
    product: input.product,
  });
  return totalIncluded;
}
