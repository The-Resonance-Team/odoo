// Pure port of the website_event_sale JSON-LD offer override.
// Source: odoo-old/addons/website_event_sale/models/event_event.py
//   event.event._build_offer_jsonld_vals  :9-23

/** `website.tax_display` selection (website_sale/models/website.py:325). */
export type WebsiteTaxDisplay = 'tax_included' | 'tax_excluded';

export interface OfferJsonldValsInput {
  /** The offer built by the super implementation. */
  readonly offer: Readonly<Record<string, unknown>>;
  readonly taxDisplay: WebsiteTaxDisplay;
  /** `ticket.total_price_reduce` in the ticket currency. */
  readonly ticketTotalPriceReduce: number;
  /** `ticket.total_price_reduce_taxinc` in the ticket currency. */
  readonly ticketTotalPriceReduceTaxinc: number;
  /** `ticket.currency_id._convert(price, website.currency_id, company)`. */
  readonly convertPrice: (price: number) => number;
  /** `website.currency_id.name`. */
  readonly websiteCurrencyName: string;
}

/**
 * `_build_offer_jsonld_vals` (event_event.py:9-23): the super offer enriched
 * with the ticket price in the website currency, tax included unless the
 * website displays taxes excluded.
 */
export function buildOfferJsonldVals(input: OfferJsonldValsInput): Record<string, unknown> {
  const price =
    input.taxDisplay === 'tax_excluded'
      ? input.ticketTotalPriceReduce
      : input.ticketTotalPriceReduceTaxinc;
  return {
    ...input.offer,
    price: input.convertPrice(price),
    priceCurrency: input.websiteCurrencyName,
  };
}
