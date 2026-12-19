// Delivery amounts and their website display.
// Odoo 20 sources:
//   odoo-old/addons/website_sale/models/sale_order.py:84-91
//   odoo-old/addons/website_sale/controllers/delivery.py:62-132

/** One delivery order line, with the amounts Odoo sums. */
export interface DeliveryLineAmount {
  readonly priceSubtotal: number;
  readonly priceTotal: number;
}

/**
 * _compute_amount_delivery (sale_order.py:84-91): orders without a website
 * keep 0; a tax-excluded website sums the subtotals, any other the totals.
 */
export function computeAmountDelivery(input: {
  readonly hasWebsite: boolean;
  readonly websiteTaxDisplay: string;
  readonly deliveryLines: readonly DeliveryLineAmount[];
}): number {
  if (!input.hasWebsite) return 0.0;
  return input.deliveryLines.reduce(
    (amount, line) =>
      amount + (input.websiteTaxDisplay === 'tax_excluded' ? line.priceSubtotal : line.priceTotal),
    0.0,
  );
}

/** _order_summary_values delivery keys (controllers/delivery.py:75-81). */
export function computeOrderSummaryDelivery(input: {
  readonly amountDelivery: number;
  readonly invoicePolicy: string | false | null;
}): { readonly isFreeDelivery: boolean; readonly computePriceAfterDelivery: boolean } {
  return {
    isFreeDelivery: !input.amountDelivery,
    computePriceAfterDelivery: input.invoicePolicy === 'real',
  };
}

/** shop_get_delivery_rate values (controllers/delivery.py:122-131). */
export interface DeliveryRateDisplay {
  readonly amountDelivery: number;
  readonly isFreeDelivery?: boolean;
  readonly computePriceAfterDelivery?: boolean;
}

/**
 * shop_get_delivery_rate (:122-131): a successful rate exposes its price as
 * the delivery amount, a zero price as free delivery, and the real invoice
 * policy as a price computed after delivery. A failed rate renders 0.0 only.
 */
export function computeDeliveryRateDisplay(input: {
  readonly success: boolean;
  readonly price: number;
  readonly invoicePolicy: string | false | null;
}): DeliveryRateDisplay {
  if (!input.success) return { amountDelivery: 0.0 };
  return {
    amountDelivery: input.price,
    isFreeDelivery: !input.price,
    computePriceAfterDelivery: input.invoicePolicy === 'real',
  };
}
