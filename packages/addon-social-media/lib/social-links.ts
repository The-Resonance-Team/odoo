// Pure port of the social link helpers in Odoo 20 mass_mailing
// (addons/mass_mailing/models/res_company.py): _get_social_media_links,
// update_social_links and get_mailing_snippet_info. Storage, ORM and views
// stay with the caller.
//
// Source: odoo-old/addons/mass_mailing/models/res_company.py:8-40.

import { SOCIAL_MEDIA_FIELDS, type SocialMediaField } from './fields';

export interface CompanySocialValues {
  readonly logo?: unknown;
  readonly website?: string | null;
  readonly email?: string | null;
  readonly social_twitter?: string | null;
  readonly social_facebook?: string | null;
  readonly social_github?: string | null;
  readonly social_linkedin?: string | null;
  readonly social_youtube?: string | null;
  readonly social_instagram?: string | null;
  readonly social_tiktok?: string | null;
  readonly social_discord?: string | null;
}

export interface PartnerAddressValues {
  readonly contact_address?: string | null;
  readonly display_address?: string | null;
}

export type SocialMediaLinks = Readonly<Record<SocialMediaField, string | null | undefined>>;

export function getSocialMediaLinks(company: CompanySocialValues): SocialMediaLinks {
  const result: Record<string, string | null | undefined> = {};
  for (const field of SOCIAL_MEDIA_FIELDS) {
    result[field] = (company as Record<string, unknown>)[field] as string | null | undefined;
  }
  return result as SocialMediaLinks;
}

export function getSocialLinks(company: CompanySocialValues): SocialMediaLinks {
  return getSocialMediaLinks(company);
}

export function authorizedSocialLinkKeys(): readonly SocialMediaField[] {
  return SOCIAL_MEDIA_FIELDS;
}

export function validateSocialLinkKeys(keys: readonly string[]): void {
  const authorized = new Set<string>(SOCIAL_MEDIA_FIELDS);
  for (const key of keys) {
    if (!authorized.has(key)) {
      throw new Error(
        '%(key)s is not a valid social link field name, use write instead.'.replace('%(key)s', key),
      );
    }
  }
}

export function planSocialLinkUpdate(
  company: CompanySocialValues,
  updates: Readonly<Record<string, string | null>>,
): Readonly<Record<string, string | null>> {
  validateSocialLinkKeys(Object.keys(updates));
  return { ...updates };
}

export function updateSocialLinks(
  company: CompanySocialValues,
  updates: Readonly<Record<string, string | null>>,
): Readonly<Record<string, string | null>> {
  return planSocialLinkUpdate(company, updates);
}

export interface MailingSnippetInfo {
  readonly has_logo: boolean;
  readonly website: string | null;
  readonly email: string | null;
  readonly contact_address: string | null;
  readonly display_address: string | null;
  readonly social_links: SocialMediaLinks;
}

export function getMailingSnippetInfo(
  company: CompanySocialValues,
  partner: PartnerAddressValues = {},
  hasLogo: boolean = Boolean(company.logo),
): MailingSnippetInfo {
  return {
    has_logo: hasLogo,
    website: company.website ?? null,
    email: company.email ?? null,
    contact_address: partner.contact_address ?? null,
    display_address: partner.display_address ?? null,
    social_links: getSocialMediaLinks(company),
  };
}

export const get_social_media_links = getSocialMediaLinks;
