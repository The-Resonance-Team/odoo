// Pure ports of the website_partner publish/subtype behavior.
// Sources:
//   odoo-old/addons/website_partner/models/res_partner.py
//     _track_log_get_default_subtype :21-27
//   odoo-old/addons/website_partner/data/website_partner_data.xml
//     mt_partner_published, mt_partner_unpublished
// env.ref resolution, mail.message.subtype records and message posting stay
// in the caller.

import { IS_PUBLISHED_FIELD } from './fields';

export const PARTNER_PUBLISHED_SUBTYPE_XMLID = 'website_partner.mt_partner_published';
export const PARTNER_UNPUBLISHED_SUBTYPE_XMLID = 'website_partner.mt_partner_unpublished';

/** One `mail.message.subtype` record declared by website_partner_data.xml. */
export interface PartnerSubtypeRecord {
  readonly xmlid: string;
  readonly name: string;
  readonly resModel: 'res.partner';
  readonly default: false;
  readonly description: string;
}

/** The two noupdate subtypes of website_partner_data.xml. */
export const PARTNER_SUBTYPE_RECORDS: readonly PartnerSubtypeRecord[] = [
  {
    xmlid: PARTNER_PUBLISHED_SUBTYPE_XMLID,
    name: 'Partner published',
    resModel: 'res.partner',
    default: false,
    description: 'Partner Published',
  },
  {
    xmlid: PARTNER_UNPUBLISHED_SUBTYPE_XMLID,
    name: 'Partner unpublished',
    resModel: 'res.partner',
    default: false,
    description: 'Partner Unpublished',
  },
];

export type PartnerTrackingSubtype =
  | { readonly kind: 'subtype'; readonly xmlid: string }
  | { readonly kind: 'fallback' };

export interface PartnerTrackingSubtypeInput {
  /** Keys of `track_init_values`. */
  readonly trackInitValues: readonly string[];
  readonly isPublished: boolean;
  /** `env.ref(published xmlid, raise_if_not_found=False)` resolved to a record. */
  readonly publishedSubtypeAvailable: boolean;
  /** `env.ref(unpublished xmlid, raise_if_not_found=False)` resolved to a record. */
  readonly unpublishedSubtypeAvailable: boolean;
}

/**
 * `_track_log_get_default_subtype` (res_partner.py:21-27): when
 * `is_published` is tracked, the matching subtype if its xmlid resolves,
 * otherwise the super() subtype; any other tracked field keeps the super()
 * subtype.
 */
export function partnerTrackingSubtype(input: PartnerTrackingSubtypeInput): PartnerTrackingSubtype {
  if (!input.trackInitValues.includes(IS_PUBLISHED_FIELD)) {
    return { kind: 'fallback' };
  }
  if (input.isPublished) {
    return input.publishedSubtypeAvailable
      ? { kind: 'subtype', xmlid: PARTNER_PUBLISHED_SUBTYPE_XMLID }
      : { kind: 'fallback' };
  }
  return input.unpublishedSubtypeAvailable
    ? { kind: 'subtype', xmlid: PARTNER_UNPUBLISHED_SUBTYPE_XMLID }
    : { kind: 'fallback' };
}
