// sale.order.template.line purchase price forwarding
// (odoo-old/addons/sale_margin/models/sale_order_template_line.py:13-18).
//
// The template's currency conversion is the caller's (pkg-currency), like the
// other currency conversions in this package.

/** The field the addon adds to sale.order.template.line (:9-11). */
export const SALE_ORDER_TEMPLATE_LINE_MARGIN_FIELDS = ['purchase_price'] as const;

export interface TemplateOrderLineValuesInput {
  readonly productId: bigint | null;
  readonly purchasePrice: number;
  /** The values returned by the super _prepare_order_line_values. */
  readonly values: Readonly<Record<string, unknown>>;
  /** sale.order.template.currency_id._convert(from_amount, to_currency). */
  readonly convertPrice: (amount: number) => number;
}

/**
 * _prepare_order_line_values (:13-18): a productless template line passes its
 * purchase price, converted from the template currency to the order currency.
 */
export function prepareTemplateOrderLineValues(
  input: TemplateOrderLineValuesInput,
): Record<string, unknown> {
  if (input.productId !== null) return { ...input.values };
  return {
    ...input.values,
    purchase_price: input.convertPrice(input.purchasePrice),
  };
}
