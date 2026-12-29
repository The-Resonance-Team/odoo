// Pure ports of the website_partner structured-data and breadcrumb methods.
// Source: odoo-old/addons/website_partner/models/res_partner.py
//   _prepare_jsonld_vals           :29-53
//   _get_breadcrumb_items          :55-60
//   _build_profilepage_jsonld_vals :62-68
//   _get_jsonld_dict               :70-79
// Recordsets, the website record, base URLs, image URLs, the PostalAddress
// builder, JSON serialization and translations stay in the caller.

import { PARTNERS_PATH } from './fields';

export type JsonLd = Record<string, unknown>;

export interface PartnerJsonldInput {
  /** `is_company` decides Organization vs Person (:33). */
  readonly isCompany: boolean;
  readonly displayName: string;
  /** `_get_localized_absolute_url()` (:34). */
  readonly partnerUrl: string;
  /** `website.get_base_url()` (:32), prepended to the image URL only. */
  readonly baseUrl: string;
  readonly phone?: string | null;
  readonly email?: string | null;
  readonly website?: string | null;
  readonly websiteShortDescription?: string | null;
  /** Already-built schema.org PostalAddress; {} when the address is empty. */
  readonly address?: Readonly<Record<string, string>> | null;
  /** `website.image_url(partner, 'image_1024')`, a relative URL or falsy. */
  readonly imageUrl?: string | null;
}

/**
 * `_prepare_jsonld_vals` (res_partner.py:29-53): the Partner/Organization
 * schema. Optional properties are added only when their value is truthy,
 * matching Odoo's `if` guards.
 */
export function preparePartnerJsonldVals(input: PartnerJsonldInput): JsonLd {
  const schemaType = input.isCompany ? 'Organization' : 'Person';
  const vals: JsonLd = {
    '@type': schemaType,
    '@id': `${input.partnerUrl}/#${schemaType.toLowerCase()}`,
    name: input.displayName,
    mainEntityOfPage: input.partnerUrl,
  };
  if (input.phone) {
    vals.telephone = input.phone;
  }
  if (input.email) {
    vals.email = input.email;
  }
  if (input.website) {
    vals.url = input.website;
  }
  if (input.websiteShortDescription) {
    vals.description = input.websiteShortDescription;
  }
  if (input.address && Object.keys(input.address).length > 0) {
    vals.address = input.address;
  }
  if (input.imageUrl) {
    vals.image = `${input.baseUrl}${input.imageUrl}`;
  }
  return vals;
}

/**
 * `_build_profilepage_jsonld_vals` (res_partner.py:62-68): the ProfilePage
 * wrapping the partner schema at the same URL.
 */
export function buildProfilePageJsonldVals(input: PartnerJsonldInput): JsonLd {
  return {
    '@type': 'ProfilePage',
    url: input.partnerUrl,
    mainEntity: preparePartnerJsonldVals(input),
  };
}

/** One `(name, relative url)` breadcrumb entry (:57-59). */
export type BreadcrumbItem = readonly [name: string, url: string];

/** `self.env._("Find Resellers")` (:57), the English msgid. */
export const FIND_RESELLERS_LABEL = 'Find Resellers';

export interface PartnerBreadcrumbInput {
  /** `super()._get_breadcrumb_items(is_detail_page)`, e.g. [['Home', '/']]. */
  readonly baseItems: readonly BreadcrumbItem[];
  readonly isDetailPage: boolean;
  readonly displayName: string;
  /** `self.website_url` of the partner (:59). */
  readonly websiteUrl: string;
}

/**
 * `_get_breadcrumb_items` (res_partner.py:55-60): the inherited trail, then
 * the resellers index and, on a detail page, the partner itself. The list is
 * copied instead of mutating the inherited one; labels are English msgids.
 */
export function getPartnerBreadcrumbItems(input: PartnerBreadcrumbInput): BreadcrumbItem[] {
  const items: BreadcrumbItem[] = input.baseItems.map(([name, url]) => [name, url]);
  items.push([FIND_RESELLERS_LABEL, PARTNERS_PATH]);
  if (input.isDetailPage) {
    items.push([input.displayName, input.websiteUrl]);
  }
  return items;
}

/** The arguments Odoo passes to `_build_collectionpage_jsonld_vals` (:76-78). */
export interface ResellersCollection {
  /** `self.env._("Resellers")`; the English msgid, translated by the caller. */
  readonly name: string;
  readonly path: string;
  readonly nameField: 'display_name';
}

export const RESELLERS_COLLECTION: ResellersCollection = {
  name: 'Resellers',
  path: PARTNERS_PATH,
  nameField: 'display_name',
};

export type PartnerJsonldAppendInput =
  | { readonly isDetailPage: true; readonly partner: PartnerJsonldInput }
  | { readonly isDetailPage: false; readonly hasPartner: boolean };

export type PartnerJsonldAppend =
  | { readonly kind: 'profile-page'; readonly vals: JsonLd }
  | { readonly kind: 'collection-page'; readonly collection: ResellersCollection };

/**
 * `_get_jsonld_dict` (res_partner.py:70-79): a detail page appends the
 * ProfilePage; a non-empty list page appends the Resellers CollectionPage;
 * otherwise only the inherited schemas remain. The CollectionPage itself is
 * built by the website mixin, so only its arguments are returned.
 */
export function planPartnerJsonldAppend(
  input: PartnerJsonldAppendInput,
): PartnerJsonldAppend | null {
  if (input.isDetailPage) {
    return { kind: 'profile-page', vals: buildProfilePageJsonldVals(input.partner) };
  }
  if (input.hasPartner) {
    return { kind: 'collection-page', collection: RESELLERS_COLLECTION };
  }
  return null;
}
