// Pure ports of event_product's event.event.ticket extensions.
// Source: odoo-old/addons/event_product/models/event_event_ticket.py (pinned
// 67611077d3ee)
//   _compute_sale_available           :16-21
//   _compute_total_price_reduce_taxinc :23-35
//   _compute_total_price_incl         :37-50
// The company tax filter, the currency resolution and the record writes are
// the caller's.

import { computeSaleAvailable } from '@odoo/addon-event/mail';

import { computeTaxIncluded } from './tax-included';
import { isTruthy } from './python-value';

import type { RoundingMethodInput } from '@odoo/pkg-tax';
import type { ProductFormulaFields, TicketTaxes } from './tax-included';

export interface TicketSaleAvailableInput {
  /** product_id.active. */
  readonly productActive: boolean;
  readonly isLaunched: boolean;
  readonly isExpired: boolean;
  readonly isSoldOut: boolean;
}

/**
 * `_compute_sale_available` (:16-21): a ticket whose product is inactive is
 * not available; the others get the base compute.
 */
export function computeTicketSaleAvailable(input: TicketSaleAvailableInput): boolean {
  if (!input.productActive) return false;
  return computeSaleAvailable(input);
}

export interface AdditionalProductTaxLine {
  /** product.lst_price. */
  readonly lstPrice: number;
  /** product._get_contextual_discount(); only the reduce compute applies it. */
  readonly contextualDiscount: number;
  /** product.taxes_id filtered on the event company. */
  readonly taxes: TicketTaxes;
  /** ticket.company_id.currency_id, or product.currency_id when there is no company. */
  readonly currencyRounding: number;
  readonly product?: ProductFormulaFields;
}

export interface TotalPriceReduceTaxIncInput {
  /** ticket.price_reduce. */
  readonly priceReduce: number;
  /** product_id.taxes_id filtered on the event company. */
  readonly taxes: TicketTaxes;
  /** ticket.company_id.currency_id.rounding. */
  readonly currencyRounding: number;
  readonly roundingMethod: RoundingMethodInput;
  readonly product?: ProductFormulaFields;
  readonly additionalProducts: readonly AdditionalProductTaxLine[];
}

/**
 * `_compute_total_price_reduce_taxinc` (:23-35): the tax-included ticket
 * price_reduce plus, for every additional product, the tax-included
 * discounted list price.
 */
export function computeTotalPriceReduceTaxInc(input: TotalPriceReduceTaxIncInput): number {
  const ticketPriceReduceTaxinc = computeTaxIncluded({
    priceUnit: input.priceReduce,
    taxes: input.taxes,
    currencyRounding: input.currencyRounding,
    roundingMethod: input.roundingMethod,
    product: input.product,
  });
  let linkedProductsPriceTaxinc = 0;
  for (const additional of input.additionalProducts) {
    const productPriceReduce = (1.0 - additional.contextualDiscount) * additional.lstPrice;
    linkedProductsPriceTaxinc += computeTaxIncluded({
      priceUnit: productPriceReduce,
      taxes: additional.taxes,
      currencyRounding: additional.currencyRounding,
      roundingMethod: input.roundingMethod,
      product: additional.product,
    });
  }
  return ticketPriceReduceTaxinc + linkedProductsPriceTaxinc;
}

export interface AdditionalProductPriceLine {
  /** product.lst_price. */
  readonly lstPrice: number;
  /** product.taxes_id filtered on the event company. */
  readonly taxes: TicketTaxes;
  /** ticket.company_id.currency_id, or product.currency_id when there is no company. */
  readonly currencyRounding: number;
  readonly product?: ProductFormulaFields;
}

export interface TotalPriceInclInput {
  /** Whether product_id is set. */
  readonly hasProduct: boolean;
  /** ticket.price. */
  readonly price: number;
  /** product_id.taxes_id filtered on the event company. */
  readonly taxes: TicketTaxes;
  /** ticket.company_id.currency_id.rounding. */
  readonly currencyRounding: number;
  readonly roundingMethod: RoundingMethodInput;
  readonly product?: ProductFormulaFields;
  readonly additionalProducts: readonly AdditionalProductPriceLine[];
}

/**
 * `_compute_total_price_incl` (:37-50): the tax-included ticket price when
 * both the product and the price are set, plus the tax-included list price of
 * every additional product.
 */
export function computeTotalPriceIncl(input: TotalPriceInclInput): number {
  let ticketPriceIncl = 0;
  if (input.hasProduct && isTruthy(input.price)) {
    ticketPriceIncl = computeTaxIncluded({
      priceUnit: input.price,
      taxes: input.taxes,
      currencyRounding: input.currencyRounding,
      roundingMethod: input.roundingMethod,
      product: input.product,
    });
  }
  let linkedProductsPriceTaxinc = 0;
  for (const additional of input.additionalProducts) {
    linkedProductsPriceTaxinc += computeTaxIncluded({
      priceUnit: additional.lstPrice,
      taxes: additional.taxes,
      currencyRounding: additional.currencyRounding,
      roundingMethod: input.roundingMethod,
      product: additional.product,
    });
  }
  return ticketPriceIncl + linkedProductsPriceTaxinc;
}
