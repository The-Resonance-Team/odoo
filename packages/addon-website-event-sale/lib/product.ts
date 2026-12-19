// Pure ports of the website_event_sale product extensions.
// Source: odoo-old/addons/website_event_sale/models/product.py
//   product.product._can_return_content              :12-28
//   product.product._get_product_placeholder_filename :30-33
//   product.template._get_product_types_allow_zero_price :38-41

/** The image sizes `_can_return_content` opens to public users. */
export const EVENT_TICKET_IMAGE_FIELDS: readonly string[] = [1920, 1024, 512, 256, 128].map(
  (size) => `image_${size}`,
);

export interface CanReturnContentInput {
  readonly fieldName?: string | null;
  /** Whether the product has any `event_ticket_ids`. */
  readonly hasEventTickets: boolean;
  /** `super()._can_return_content(field_name, access_token)`. */
  readonly superAllowed: boolean;
}

/**
 * `_can_return_content` (product.py:12-28): a ticket product's image is
 * public even when the product is unpublished; every other field keeps the
 * super decision.
 */
export function canReturnProductContent(input: CanReturnContentInput): boolean {
  if (
    input.hasEventTickets &&
    input.fieldName &&
    EVENT_TICKET_IMAGE_FIELDS.includes(input.fieldName)
  ) {
    return true;
  }
  return input.superAllowed;
}

export const EVENT_TICKET_PLACEHOLDER_FILENAME =
  'website_event_sale/static/img/event_ticket_placeholder_thumbnail.png';

export interface PlaceholderFilenameInput {
  readonly hasEventTickets: boolean;
  readonly superFilename: string;
}

/**
 * `_get_product_placeholder_filename` (product.py:30-33): a ticket product
 * uses the event ticket placeholder, others keep the super filename.
 */
export function getProductPlaceholderFilename(input: PlaceholderFilenameInput): string {
  return input.hasEventTickets ? EVENT_TICKET_PLACEHOLDER_FILENAME : input.superFilename;
}

/**
 * `_get_product_types_allow_zero_price` (product.py:38-41): the super types
 * plus 'event', always appended like Odoo's list concatenation.
 */
export function getProductTypesAllowZeroPrice(superTypes: readonly string[]): string[] {
  return [...superTypes, 'event'];
}
