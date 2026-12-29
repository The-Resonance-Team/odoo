// Pure event.sponsor behavior.
// Source: odoo-old/addons/website_event_exhibitor/models/event_sponsor.py
// (pinned 67611077d3ee). Recordsets and stored fields stay with the caller.

import { isHtmlEmpty } from './html';

/** `exhibitor_type` selection (:38-40). */
export const EXHIBITOR_TYPES = {
  sponsor: 'Footer Logo Only',
  exhibitor: 'Exhibitor',
  online: 'Online Exhibitor',
} as const;

export type ExhibitorType = keyof typeof EXHIBITOR_TYPES;

/** `exhibitor_type` default (:40). */
export const DEFAULT_EXHIBITOR_TYPE: ExhibitorType = 'sponsor';

/** `display_ribbon_style` selection of `event.sponsor.type` (:17-21). */
export const SPONSOR_RIBBON_STYLES = {
  no_ribbon: 'No Ribbon',
  Gold: 'Gold',
  Silver: 'Silver',
  Bronze: 'Bronze',
} as const;

export type SponsorRibbonStyle = keyof typeof SPONSOR_RIBBON_STYLES;

/** `display_ribbon_style` default (:21). */
export const DEFAULT_SPONSOR_RIBBON_STYLE: SponsorRibbonStyle = 'no_ribbon';

/** The default sponsor logo when neither the sponsor nor its partner has one (:109). */
export const DEFAULT_SPONSOR_IMAGE_URL =
  '/website_event_exhibitor/static/src/img/event_sponsor_default.svg';

/**
 * `event.sponsor.type._default_sequence` (:12-13): the highest sequence plus
 * one, and 1 when the table is empty (`sequence or 0`).
 */
export function defaultSponsorTypeSequence(highestSequence: number | null | undefined): number {
  return (highestSequence || 0) + 1;
}

/**
 * `event.sponsor._default_sponsor_type_id` (:26-27): Odoo searches
 * `order="sequence desc", limit=1`, i.e. the highest sequence. Ties are the
 * caller's search order.
 */
export function pickDefaultSponsorTypeId(
  types: readonly { readonly id: number; readonly sequence: number }[],
): number | null {
  let best: { id: number; sequence: number } | null = null;
  for (const type of types) {
    if (!best || type.sequence > best.sequence) best = type;
  }
  return best ? best.id : null;
}

/**
 * `_synchronize_with_partner` (:111-116): keep the sponsor's own value, else
 * take the partner's. Setting it never writes back to the partner.
 */
export function synchronizeWithPartner<T>(current: T | null | undefined, partnerValue: T): T {
  return current ? current : partnerValue;
}

/** `_compute_url` (:78-82): the partner website wins or fills an empty url. */
export function computeSponsorUrl(
  partnerWebsite: string | null,
  currentUrl: string | null,
): string | null {
  if (partnerWebsite || !currentUrl) return partnerWebsite;
  return currentUrl;
}

/** Which record `_compute_website_image_url` (:100-109) takes the image from. */
export type WebsiteImageSource = 'sponsor' | 'partner' | 'default';

/** `_compute_website_image_url` image choice; the url itself is the caller's. */
export function computeWebsiteImageSource(
  sponsorImage: string | null,
  partnerImage: string | null,
): WebsiteImageSource {
  if (sponsorImage) return 'sponsor';
  if (partnerImage) return 'partner';
  return 'default';
}

/** `_compute_country_flag_url` (:154-160): the country image, or False. */
export function computeCountryFlagUrl(countryImageUrl: string | null): string | null {
  return countryImageUrl || null;
}

/**
 * `_compute_website_description` (:119-123): an empty sponsor description
 * falls back to the partner's.
 */
export function computeWebsiteDescription(
  current: string | null | undefined,
  partnerDescription: string | null | undefined,
): string | null | undefined {
  return isHtmlEmpty(current) ? partnerDescription : current;
}

/**
 * `_compute_website_url` (:166-171): the exhibitor page path, only once the
 * sponsor has an id. `null` means "keep the current value".
 */
export function computeSponsorWebsiteUrl(
  hasId: boolean,
  eventSlug: string,
  sponsorSlug: string,
): string | null {
  if (!hasId) return null;
  return `/event/${eventSlug}/exhibitor/${sponsorSlug}`;
}
