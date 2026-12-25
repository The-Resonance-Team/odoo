// Pure port of the `website_partnership` website-builder settings and template
// decisions. The views, assets and QWeb rendering stay with the caller; this
// file keeps the view xmlids, the image format map and the template booleans.
//
// Sources:
//   odoo-old/addons/website_partnership/static/src/website_builder/website_partnership_option.xml
//   odoo-old/addons/website_partnership/static/src/website_builder/partner_page_option.xml
//   odoo-old/addons/website_partnership/views/website_partnership_templates.xml

/** The settings views the builder options toggle (the `is_view_active` keys). */
export const SETTINGS_VIEWS = {
  contactDetails: 'website_partnership.contact_details',
  partnerAddress: 'website_partnership.o_wcrm_partner_address',
  search: 'website_partnership.search_setting',
  companiesOnly: 'website_partnership.companies_only_setting',
  categories: 'website_partnership.categories_setting',
  linkedPartnerPage: 'website_partnership.linked_partner_page_setting',
  imageOneOne: 'website_partnership.image_one_one_partner_page',
  imageSixFive: 'website_partnership.image_six_five_partner_page',
  imageFourFive: 'website_partnership.image_four_five_partner_page',
} as const;

/** The card image height of the base template (`templates:89`). */
export const DEFAULT_PARTNER_IMAGE_HEIGHT = 208;

export interface PartnerImageFormat {
  readonly label: string;
  readonly height: number;
  readonly view: string;
}

/** The Image Format select: option label, card height and the view it activates. */
export const PARTNER_IMAGE_FORMATS = {
  '1:1': { label: '1:1', height: 300, view: SETTINGS_VIEWS.imageOneOne },
  '6:5': { label: '6:5', height: 250, view: SETTINGS_VIEWS.imageSixFive },
  '4:5': { label: '4:5', height: 375, view: SETTINGS_VIEWS.imageFourFive },
} as const satisfies Record<string, PartnerImageFormat>;

export type PartnerImageFormatKey = keyof typeof PARTNER_IMAGE_FORMATS;

/** The card image height for the selected format; the base 208 without one. */
export function partnerImageHeight(format?: PartnerImageFormatKey | null): number {
  return format ? PARTNER_IMAGE_FORMATS[format].height : DEFAULT_PARTNER_IMAGE_HEIGHT;
}

/**
 * The `contact_details` t-set of the partner page (`templates:142`) with the
 * Contact Details override (`templates:157-161`): details only show on a
 * customer page, and only when the setting passes them in.
 */
export function partnerContactDetails(isCustomerPage: boolean, contactDetails: boolean): boolean {
  return isCustomerPage ? contactDetails : false;
}
