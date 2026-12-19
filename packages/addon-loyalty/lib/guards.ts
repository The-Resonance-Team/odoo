// Pure ports of the loyalty guards on product and pricelist records of
// Odoo 20.
// Source: odoo-old/addons/loyalty/models/ (pinned 67611077d3ee):
//   product_pricelist.py action_archive :10-25
//   product_product.py  write          :10-34
//   product_product.py  _unlink_except_loyalty_products :36-52
//   product_template.py _unlink_except_loyalty_products :20-33
// The searches and the archive/unlink stay in the caller; these functions
// decide whether the action is refused and with which message.

/**
 * product.pricelist.action_archive (product_pricelist.py:10-25): an active
 * promotion program using the pricelist blocks archiving.
 */
export function checkPricelistArchive(activeProgramNames: readonly string[]): string | null {
  if (activeProgramNames.length === 0) {
    return null;
  }
  return (
    'This pricelist may not be archived. ' +
    `It is being used for active promotion programs: ${activeProgramNames.join(', ')}`
  );
}

/**
 * product.product.write (product_product.py:10-34): archiving a product that
 * an active reward uses as discount line or discounted product is refused.
 */
export function checkProductArchive(input: {
  readonly isBeingArchived: boolean;
  readonly hasActiveRewardUsingProduct: boolean;
}): string | null {
  if (input.isBeingArchived && input.hasActiveRewardUsingProduct) {
    return 'This product may not be archived. It is being used for an active promotion program.';
  }
  return null;
}

/**
 * product.product._unlink_except_loyalty_products (product_product.py:36-52)
 * and product.template._unlink_except_loyalty_products
 * (product_template.py:20-33): the gift card and eWallet products may not be
 * deleted, only archived.
 */
export function checkLoyaltyProductUnlink(input: {
  readonly isGiftCardProduct: boolean;
  readonly isEwalletProduct: boolean;
  readonly displayName: string;
}): string | null {
  if (!input.isGiftCardProduct && !input.isEwalletProduct) {
    return null;
  }
  return (
    `You cannot delete ${input.displayName} as it is used in 'Coupons & Loyalty'. ` +
    'Please archive it instead.'
  );
}
