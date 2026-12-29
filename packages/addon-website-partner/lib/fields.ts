// Pure ports of Odoo 20 website_partner res.partner metadata and URL math.
// Source: odoo-old/addons/website_partner/models/res_partner.py
//   _inherit                  :9
//   website_description       :11
//   website_short_description :12
//   is_published              :13
//   _compute_website_url      :15-19
// The ir.http slug, the website_url storage and the ORM stay in the caller.

/** `_name` of the extended model (res_partner.py:8). */
export const RES_PARTNER_MODEL = 'res.partner';

/** `_inherit` (res_partner.py:9): the models whose behavior the addon extends. */
export const PARTNER_MODEL_INHERITS = [
  'res.partner',
  'website.seo.metadata',
  'website.structured_data.mixin',
] as const;

/** The relative path of the partner page and of its breadcrumb entries (:19, :57). */
export const PARTNERS_PATH = '/partners';

/** `is_published`, the tracked field of `_track_log_get_default_subtype` (:23). */
export const IS_PUBLISHED_FIELD = 'is_published';

export type PartnerWebsiteFieldType = 'html' | 'text' | 'boolean';

/**
 * One field the addon declares on res.partner, with only the attributes the
 * addon sets explicitly; the rest are Odoo defaults or inherited values.
 */
export interface PartnerWebsiteField {
  readonly name: string;
  readonly type: PartnerWebsiteFieldType;
  readonly string?: string;
  /** `translate=html_translate` is reported as 'html', `translate=True` as true. */
  readonly translate?: 'html' | true;
  readonly stripStyle?: true;
  readonly sanitizeOverridable?: true;
  readonly prefetch?: false;
  readonly tracking?: true;
}

/** The fields of res_partner.py:11-13, in source order. */
export const PARTNER_WEBSITE_FIELDS: readonly PartnerWebsiteField[] = [
  {
    name: 'website_description',
    type: 'html',
    string: 'Website Partner Full Description',
    translate: 'html',
    stripStyle: true,
    sanitizeOverridable: true,
    prefetch: false,
  },
  {
    name: 'website_short_description',
    type: 'text',
    string: 'Website Partner Short Description',
    translate: true,
  },
  {
    name: 'is_published',
    type: 'boolean',
    tracking: true,
  },
];

/** `/partners/<slug>` (:19, :29, :57). */
export function partnerPath(slug: string): string {
  return `${PARTNERS_PATH}/${slug}`;
}

/**
 * `_compute_website_url` (res_partner.py:15-19): a partner with an id
 * overrides the inherited `website_url` with its partner page path. A new
 * record keeps the inherited value (Odoo's super() sets '#'), signalled by
 * null. The slug is `ir.http._slug(partner)` and stays the caller's.
 */
export function partnerWebsiteUrl(
  partnerId: number | false | null | undefined,
  slug: string,
): string | null {
  if (!partnerId) {
    return null;
  }
  return partnerPath(slug);
}
