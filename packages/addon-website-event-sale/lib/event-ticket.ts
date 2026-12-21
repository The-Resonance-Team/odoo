// Pure port of the website_event_sale ticket price decision.
// Source: odoo-old/addons/website_event_sale/models/event_ticket.py
//   event.event.ticket._show_discount  :7-23

export interface TicketDiscountInput {
  /** `total_price`: ticket price plus additional products, in the ticket currency. */
  readonly totalPrice: number;
  /** `total_price_reduce`: the same total after the contextual pricelist. */
  readonly totalPriceReduce: number;
  /**
   * `pricelist_item._show_discount_on_shop()` for the rule
   * `pricelist._get_product_rule(product, quantity=1.0)` picks. False when
   * there is no contextual pricelist or no matching rule: Odoo browses an
   * empty `product.pricelist.item` and `_show_discount_on_shop` returns
   * False for an empty recordset
   * (website_sale/models/product_pricelist_item.py:9-20).
   */
  readonly pricelistItemShowsDiscount: boolean;
}

/**
 * `_show_discount` (event_ticket.py:7-23): a ticket shows its discount only
 * when it has a price, its contextual pricelist rule is a discount the shop
 * may strike through, and that rule actually lowered the price.
 */
export function shouldShowTicketDiscount(input: TicketDiscountInput): boolean {
  if (!input.totalPrice) {
    return false;
  }
  return input.pricelistItemShowsDiscount && input.totalPrice - input.totalPriceReduce > 0;
}
