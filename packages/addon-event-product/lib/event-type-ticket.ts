// Pure ports of event_product's event.type.ticket extensions.
// Source: odoo-old/addons/event_product/models/event_type_ticket.py (pinned
// 67611077d3ee)
//   _compute_price                    :41-47
//   _compute_total_price              :49-52
//   _compute_description              :54-61
//   _compute_price_reduce             :68-78
//   _get_event_ticket_fields_whitelist :101-104
// The ORM reads (product prices, pricelist context) are inputs.

import { getEventTicketFieldsWhitelist as getBaseEventTicketFieldsWhitelist } from '@odoo/addon-event/mail';

import { isTruthy } from './python-value';

export interface TicketPriceInput {
  /** Whether product_id is set. */
  readonly hasProduct: boolean;
  /** product_id.lst_price. */
  readonly productLstPrice: number;
  /** The current price. */
  readonly price: number;
}

/**
 * `_compute_price` (:41-47): a product with a non-zero list price wins,
 * otherwise a falsy price is initialized to 0.
 */
export function computeTicketPrice(input: TicketPriceInput): number {
  if (input.hasProduct && isTruthy(input.productLstPrice)) {
    return input.productLstPrice;
  }
  if (!isTruthy(input.price)) return 0;
  return input.price;
}

export interface TicketTotalPriceInput {
  readonly price: number;
  /** additional_product_ids.mapped('lst_price'). */
  readonly additionalProductLstPrices: readonly number[];
}

/** `_compute_total_price` (:49-52): the ticket price plus every additional product list price. */
export function computeTicketTotalPrice(input: TicketTotalPriceInput): number {
  return input.additionalProductLstPrices.reduce(
    (total, lstPrice) => total + lstPrice,
    input.price,
  );
}

export interface TicketDescriptionInput {
  readonly hasProduct: boolean;
  /** product_id.description_sale. */
  readonly productDescriptionSale: string | null;
  /** The current description. */
  readonly description: string | null;
}

/**
 * `_compute_description` (:54-61): the product's sale description wins, then a
 * falsy value is initialized to False (null).
 */
export function computeTicketDescription(input: TicketDescriptionInput): string | null {
  const description =
    input.hasProduct && isTruthy(input.productDescriptionSale)
      ? input.productDescriptionSale
      : input.description;
  return isTruthy(description) ? description : null;
}

export interface TicketAdditionalProductReduceInput {
  /** product._get_contextual_discount(). */
  readonly contextualDiscount: number;
  /** product.lst_price. */
  readonly lstPrice: number;
}

export interface TicketPriceReduceInput {
  readonly price: number;
  /** product_id._get_contextual_discount(). */
  readonly contextualDiscount: number;
  readonly additionalProducts: readonly TicketAdditionalProductReduceInput[];
}

export interface TicketPriceReduceValues {
  readonly priceReduce: number;
  readonly totalPriceReduce: number;
}

/**
 * `_compute_price_reduce` (:68-78): the ticket price and every additional
 * product list price, each discounted by its contextual pricelist discount.
 * Resolving the discount (pricelist, currency, date) is the caller's.
 */
export function computeTicketPriceReduce(input: TicketPriceReduceInput): TicketPriceReduceValues {
  const priceReduce = (1.0 - input.contextualDiscount) * input.price;
  let totalAdditionalProductsPriceReduce = 0;
  for (const product of input.additionalProducts) {
    totalAdditionalProductsPriceReduce += (1.0 - product.contextualDiscount) * product.lstPrice;
  }
  return {
    priceReduce,
    totalPriceReduce: priceReduce + totalAdditionalProductsPriceReduce,
  };
}

/**
 * `_get_event_ticket_fields_whitelist` (:101-104): the base whitelist plus the
 * sale-specific fields copied from event type tickets to event tickets.
 */
export function getEventTicketFieldsWhitelist(): readonly string[] {
  return [...getBaseEventTicketFieldsWhitelist(), 'product_id', 'price'];
}
