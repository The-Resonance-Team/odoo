/**
 * The loyalty program warning shown on the e-commerce configuration: an
 * eWallet program whose top-up products are not published cannot be used.
 *
 * Odoo: `website_sale_loyalty/models/loyalty_program.py:15-20`
 * (`LoyaltyProgram._compute_show_non_published_product_warning`).
 */
export function computeShowNonPublishedProductWarning(input: {
  programType: string;
  triggerProductsPublished: readonly boolean[];
}): boolean {
  return (
    input.programType === 'ewallet' &&
    input.triggerProductsPublished.some((published) => !published)
  );
}
