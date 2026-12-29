// Cart mix guard for the eCommerce Gelato bridge.
// Odoo 20 source:
// odoo-old/addons/website_sale_gelato/models/sale_order.py:10-39
//
// Prevents mixing Gelato and non-Gelato physical products in the same cart.
// The check is on the website bridge (not only the sale_gelato constraint) so
// the customer gets a product-specific warning at add-to-cart time instead of a
// constraint error at checkout.

/** The product facts the mix guard reads. */
export interface GelatoCartProduct {
  readonly name: string;
  /** product.type in Odoo; service products do not require delivery. */
  readonly type: string;
  /** Gelato product UID; truthy when the product is a Gelato product. */
  readonly gelatoProductUid?: string | false | null;
}

/** One existing cart line fact. */
export interface GelatoCartLine {
  readonly product: GelatoCartProduct;
}

/** Result of the cart quantity verification. */
export type VerifyUpdatedQuantityResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly quantity: 0; readonly warning: string };

function isDeliverable(product: GelatoCartProduct): boolean {
  return product.type !== 'service';
}

function isGelatoProduct(product: GelatoCartProduct): boolean {
  return Boolean(product.gelatoProductUid);
}

/**
 * Whether adding/updating `candidate` would mix Gelato and non-Gelato
 * deliverable products in the cart.
 *
 * Mirrors `_verify_updated_quantity` (sale_order.py:11-39): only deliverable
 * (non-service) products participate. Mixing is when the candidate is Gelato
 * and any existing deliverable line is not, or the reverse.
 */
export function mixesGelatoProducts(
  candidate: GelatoCartProduct,
  orderLines: readonly GelatoCartLine[],
): boolean {
  if (!isDeliverable(candidate)) {
    return false;
  }
  const candidateIsGelato = isGelatoProduct(candidate);
  return orderLines.some((line) => {
    const lineProduct = line.product;
    if (!isDeliverable(lineProduct)) {
      return false;
    }
    const lineIsGelato = isGelatoProduct(lineProduct);
    return (candidateIsGelato && !lineIsGelato) || (!candidateIsGelato && lineIsGelato);
  });
}

/** The warning message Odoo shows when mixing is detected. */
export function gelatoMixWarning(productName: string): string {
  return (
    `The product ${productName} cannot be added to the cart as it requires separate` +
    ' shipping. Please place your order for the current cart first.'
  );
}

/**
 * Port of `sale.order._verify_updated_quantity` (website_sale_gelato).
 *
 * Returns a blocking result (qty 0 + warning) when Gelato and non-Gelato
 * deliverable products would mix; otherwise returns `{ allowed: true }` so the
 * caller can delegate to the base `website_sale` implementation.
 */
export function verifyUpdatedQuantity(
  candidate: GelatoCartProduct,
  orderLines: readonly GelatoCartLine[],
): VerifyUpdatedQuantityResult {
  if (mixesGelatoProducts(candidate, orderLines)) {
    return { allowed: false, quantity: 0, warning: gelatoMixWarning(candidate.name) };
  }
  return { allowed: true };
}
