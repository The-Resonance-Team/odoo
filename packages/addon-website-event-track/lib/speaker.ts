// Pure ports of event.track speaker and contact computes.
// Source: odoo-old/addons/website_event_track/models/event_track.py
// (pinned 67611077d3ee):
//   _compute_partner_name          :199-203
//   _compute_partner_email         :205-209
//   _compute_partner_phone         :211-215
//   _compute_partner_biography     :217-224
//   _compute_partner_function      :226-230
//   _compute_partner_company_name  :232-237
//   _compute_partner_tag_line      :240-262
//   _compute_partner_image         :264-270
//   _compute_contact_email         :272-276
//   _compute_contact_phone         :278-283
// Odoo's `readonly=False` computes keep a user value: each function returns
// the current value when the compute would not assign. Translations are not
// ported; the tag line uses Odoo's English msgids.
import { isHtmlEmpty } from './text';

/** The res.partner fields read by the speaker computes. */
export interface SpeakerPartner {
  readonly name?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly websiteDescription?: string | null;
  readonly function?: string | null;
  readonly parentName?: string | null;
  readonly isCompany?: boolean;
  readonly image256?: string | null;
}

export interface SpeakerFieldInput {
  readonly partner: SpeakerPartner | null;
  readonly current: string | null;
}

/** `_compute_partner_name` (:199-203): the partner name when empty. */
export function computePartnerName({ partner, current }: SpeakerFieldInput): string | null {
  if (partner && !current) return partner.name ?? null;
  return current;
}

/** `_compute_partner_email` (:205-209): the partner email when empty. */
export function computePartnerEmail({ partner, current }: SpeakerFieldInput): string | null {
  if (partner && !current) return partner.email ?? null;
  return current;
}

/** `_compute_partner_phone` (:211-215): the partner phone when empty. */
export function computePartnerPhone({ partner, current }: SpeakerFieldInput): string | null {
  if (partner && !current) return partner.phone ?? null;
  return current;
}

/**
 * `_compute_partner_biography` (:217-224): empty biography takes the
 * partner's website description; a biography that is only void HTML is
 * replaced when the partner has real content.
 */
export function computePartnerBiography({ partner, current }: SpeakerFieldInput): string | null {
  const partnerDescription = partner?.websiteDescription ?? null;
  if (!current) return partnerDescription;
  if (partner && isHtmlEmpty(current) && !isHtmlEmpty(partnerDescription)) {
    return partnerDescription;
  }
  return current;
}

/** `_compute_partner_function` (:226-230): the partner job position when empty. */
export function computePartnerFunction({ partner, current }: SpeakerFieldInput): string | null {
  if (partner && !current) return partner.function ?? null;
  return current;
}

/**
 * `_compute_partner_company_name` (:232-237): a company partner's name wins;
 * otherwise the parent company name fills an empty value.
 */
export function computePartnerCompanyName({ partner, current }: SpeakerFieldInput): string | null {
  if (partner?.isCompany) return partner.name ?? null;
  if (!current) return partner?.parentName ?? null;
  return current;
}

export interface TagLineInput {
  readonly partnerName: string | null;
  readonly partnerFunction: string | null;
  readonly partnerCompanyName: string | null;
}

/**
 * `_compute_partner_tag_line` (:240-262): "name, function at company",
 * "name, function", "name from company", or just the name.
 */
export function computePartnerTagLine({
  partnerName,
  partnerFunction,
  partnerCompanyName,
}: TagLineInput): string | null {
  if (!partnerName) return null;
  if (partnerFunction) {
    if (partnerCompanyName) {
      return `${partnerName}, ${partnerFunction} at ${partnerCompanyName}`;
    }
    return `${partnerName}, ${partnerFunction}`;
  }
  if (partnerCompanyName) return `${partnerName} from ${partnerCompanyName}`;
  return partnerName;
}

/** `_compute_partner_image` (:264-270): the partner image when empty. */
export function computePartnerImage({ partner, current }: SpeakerFieldInput): string | null {
  if (!current) return partner?.image256 ?? null;
  return current;
}

/**
 * `_compute_contact_email` (:272-276): unlike the speaker email this always
 * takes the partner email when a partner is set.
 */
export function computeContactEmail({ partner, current }: SpeakerFieldInput): string | null {
  if (partner) return partner.email ?? null;
  return current;
}

/** `_compute_contact_phone` (:278-283): the partner phone when set. */
export function computeContactPhone({ partner, current }: SpeakerFieldInput): string | null {
  if (partner) return partner.phone ?? null;
  return current;
}
