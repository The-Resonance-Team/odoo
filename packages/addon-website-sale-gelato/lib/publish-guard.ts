// Publish and print-image guards for the eCommerce Gelato bridge.
// Odoo 20 sources:
// odoo-old/addons/website_sale_gelato/models/product_template.py:10-30
// odoo-old/addons/website_sale_gelato/models/product_document.py:10-24

/** Product template facts read by the publish guard. */
export interface GelatoPublishTemplate {
  /** Gelato template reference; falsy when the template is not a Gelato template. */
  readonly gelatoTemplateRef?: string | false | null;
  readonly isPublished: boolean;
  /** True when any Gelato print image is missing its raw content. */
  readonly gelatoMissingImages: boolean;
}

/** Error raised by `_check_print_images_are_set_before_publishing`. */
export const PRINT_IMAGES_REQUIRED_MESSAGE =
  'Print images must be set on products before they can be published.';

/**
 * Port of `_check_print_images_are_set_before_publishing`
 * (product_template.py:13-21).
 *
 * Only Gelato templates (those with a template ref) are checked. Publishing is
 * rejected when print images are missing.
 */
export function canPublishGelatoTemplate(template: GelatoPublishTemplate): boolean {
  if (!template.gelatoTemplateRef) {
    return true;
  }
  return !(template.isPublished && template.gelatoMissingImages);
}

/** Returns the validation error message when publishing is not allowed, else null. */
export function publishGelatoTemplateError(template: GelatoPublishTemplate): string | null {
  return canPublishGelatoTemplate(template) ? null : PRINT_IMAGES_REQUIRED_MESSAGE;
}

/**
 * Value applied by `_create_attributes_from_gelato_info`
 * (product_template.py:25-29).
 *
 * The bridge sets the eCommerce description from the Gelato template info
 * before delegating to `sale_gelato`'s attribute/variant creation. ORM writes
 * and the super call are out of scope; the caller applies this value.
 */
export function gelatoTemplateEcommerceDescription(templateInfo: {
  readonly description: string;
}): string {
  return templateInfo.description;
}

/** A Gelato print image fact. */
export interface GelatoPrintImage {
  readonly isGelato: boolean;
  /** res_model of the linked record. */
  readonly resModel: string;
  /** True when the image has raw content. */
  readonly hasRaw: boolean;
}

/** The template linked to a print image. */
export interface GelatoPrintImageTemplate {
  readonly isPublished: boolean;
}

/** Error raised by `_check_product_is_unpublished_before_removing_print_images`. */
export const UNPUBLISH_BEFORE_REMOVING_PRINT_IMAGES_MESSAGE =
  'Products must be unpublished before print images can be removed.';

/**
 * Port of `_check_product_is_unpublished_before_removing_print_images`
 * (product_document.py:13-24).
 *
 * Only Gelato print images attached to a `product.template` are checked.
 * Removing (clearing raw content of) a print image is rejected while the
 * template is published.
 */
export function canRemoveGelatoPrintImage(
  image: GelatoPrintImage,
  template: GelatoPrintImageTemplate,
): boolean {
  if (!(image.isGelato && image.resModel === 'product.template')) {
    return true;
  }
  return !(template.isPublished && !image.hasRaw);
}

/** Returns the validation error message when removal is not allowed, else null. */
export function removeGelatoPrintImageError(
  image: GelatoPrintImage,
  template: GelatoPrintImageTemplate,
): string | null {
  return canRemoveGelatoPrintImage(image, template)
    ? null
    : UNPUBLISH_BEFORE_REMOVING_PRINT_IMAGES_MESSAGE;
}
