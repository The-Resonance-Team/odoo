// Pure ports of the website_partner controller decisions.
// Source: odoo-old/addons/website_partner/controllers/main.py
//   _get_partners_detail_values :9-16
//   partners_detail             :19-32
// request, _unslug, _slug, exists, has_group, render, redirect and not_found
// stay in the caller.

import { partnerPath } from './fields';

/** The template rendered by `partners_detail` (main.py:31). */
export const PARTNER_PAGE_TEMPLATE = 'website_partner.partner_page';

export interface PartnerDetailValues<Partner> {
  readonly main_object: Partner;
  readonly partner: Partner;
  readonly edit_page: false;
  readonly structured_data: string | false;
}

/**
 * `_get_partners_detail_values` (main.py:9-16): the template values. The
 * partner is both the main object and the page partner, editing is disabled
 * and the structured data is the detail-page JSON-LD (False when none).
 */
export function partnerDetailValues<Partner>(
  partner: Partner,
  structuredData: string | false,
): PartnerDetailValues<Partner> {
  return {
    main_object: partner,
    partner,
    edit_page: false,
    structured_data: structuredData,
  };
}

export type PartnerDetailDecision =
  | { readonly kind: 'not-found' }
  | { readonly kind: 'redirect'; readonly path: string }
  | {
      readonly kind: 'render';
      readonly template: typeof PARTNER_PAGE_TEMPLATE;
      readonly partnerId: number;
    };

export interface PartnerDetailInput {
  /** The `<partner_id>` URL segment before unslughing. */
  readonly currentSlug: string;
  /** `_unslug(currentSlug)[1]`, null when the segment names no record. */
  readonly partnerId: number | null;
  readonly partnerExists: boolean;
  readonly websitePublished: boolean;
  readonly isWebsiteRestrictedEditor: boolean;
  /** `_slug(partner)`; only read when the partner may be viewed. */
  readonly partnerSlug: string;
}

/**
 * `partners_detail` (main.py:19-32): an id is required, the partner must
 * exist and be published unless the user is a restricted website editor, an
 * outdated slug redirects to the canonical one, and anything else is a 404.
 */
export function decidePartnerDetail(input: PartnerDetailInput): PartnerDetailDecision {
  if (!input.partnerId) {
    return { kind: 'not-found' };
  }
  const viewable =
    input.partnerExists && (input.websitePublished || input.isWebsiteRestrictedEditor);
  if (!viewable) {
    return { kind: 'not-found' };
  }
  if (input.partnerSlug !== input.currentSlug) {
    return { kind: 'redirect', path: partnerPath(input.partnerSlug) };
  }
  return {
    kind: 'render',
    template: PARTNER_PAGE_TEMPLATE,
    partnerId: input.partnerId,
  };
}
