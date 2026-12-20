/**
 * Reward products are not published, but the e-commerce must still show their
 * images and a placeholder.
 */

/** Image sizes checked by Odoo, in its order. */
export const REWARD_IMAGE_FIELDS = [
  'image_1920',
  'image_1024',
  'image_512',
  'image_256',
  'image_128',
] as const;

export const GIFT_CARD_PLACEHOLDER = 'loyalty/static/img/gift_card.png';
export const DISCOUNT_PLACEHOLDER = 'loyalty/static/img/discount_placeholder_thumbnail.png';

/**
 * Public users may read the images of a product used as a reward's discount
 * line; every other field keeps the base access decision.
 *
 * Odoo: `website_sale_loyalty/models/product_product.py:9-24`
 * (`ProductProduct._can_return_content`).
 */
export function canReturnContent(input: {
  fieldName: string | null;
  isRewardProduct: boolean;
  superCanReturn: boolean;
}): boolean {
  if (
    input.fieldName !== null &&
    (REWARD_IMAGE_FIELDS as readonly string[]).includes(input.fieldName) &&
    input.isRewardProduct
  ) {
    return true;
  }
  return input.superCanReturn;
}

/**
 * The placeholder image of a reward product: the gift card image for gift
 * card programs, the discount thumbnail otherwise. Non reward products keep
 * the base placeholder.
 *
 * Odoo: `website_sale_loyalty/models/product_product.py:26-49`
 * (`ProductProduct._get_product_placeholder_filename`).
 */
export function getProductPlaceholderFilename(input: {
  isRewardProduct: boolean;
  isGiftCardRewardProduct: boolean;
  superFilename: string;
}): string {
  if (!input.isRewardProduct) {
    return input.superFilename;
  }
  return input.isGiftCardRewardProduct ? GIFT_CARD_PLACEHOLDER : DISCOUNT_PLACEHOLDER;
}
