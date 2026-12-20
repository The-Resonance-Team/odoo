/**
 * The e-commerce promo code messages stored in the HTTP session.
 *
 * Odoo returns the error through `html_sanitize`; sanitization is a tool of the
 * web layer and stays at the caller's boundary, so the raw stored value is
 * returned here.
 */

export const PROMO_CODE_ERROR_KEY = 'error_promo_code';
export const PROMO_CODE_SUCCESS_KEY = 'successful_code';

/**
 * The stored promo code error, removed from the session when asked.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:162-168`
 * (`SaleOrder.get_promo_code_error`).
 */
export function takePromoCodeError(
  session: Map<string, string>,
  deleteValue = true,
): string | null {
  const error = session.get(PROMO_CODE_ERROR_KEY);
  if (error && deleteValue) {
    session.delete(PROMO_CODE_ERROR_KEY);
  }
  return error ?? null;
}

/**
 * The code of the last successfully applied promotion, removed from the
 * session when asked.
 *
 * Odoo: `website_sale_loyalty/models/sale_order.py:170-176`
 * (`SaleOrder.get_promo_code_success_message`).
 */
export function takePromoCodeSuccessMessage(
  session: Map<string, string>,
  deleteValue = true,
): string | null {
  const code = session.get(PROMO_CODE_SUCCESS_KEY);
  if (!code) {
    return null;
  }
  if (deleteValue) {
    session.delete(PROMO_CODE_SUCCESS_KEY);
  }
  return code;
}
