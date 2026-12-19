// Website id forwarding of the payment controllers.
// Source: Odoo 20 addons/website_payment/controllers/payment.py:10-18
// (`payment_pay`, `payment_method`) and controllers/portal.py:67-70
// (`_invoice_get_page_view_values`).

/** The keyword the payment controllers receive. */
export interface WebsiteIdContext {
  readonly website_id: number | null;
}

/**
 * Forward the current website id to a payment controller, like
 * `super().method(..., website_id=self.env.website.id, **kwargs)`.
 *
 * Odoo passes the id of the possibly empty `website` recordset, i.e. False
 * outside a website; null is this port's unset value. As in Python, a caller
 * that already passed `website_id` is an error, not an overwrite.
 */
export function withWebsiteId<T extends Record<string, unknown>>(
  values: T,
  websiteId: number | null,
): T & WebsiteIdContext {
  if (Object.hasOwn(values, 'website_id')) {
    throw new TypeError("withWebsiteId() got multiple values for keyword argument 'website_id'");
  }
  return { ...values, website_id: websiteId };
}
