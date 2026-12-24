// Mapping between the Odoo social media field names and the Prisma
// CompanySocialMedia sidecar (packages/pkg-db/prisma/models/social_media/sidecars.prisma).
// Pure data transforms; no database access.

import { SOCIAL_MEDIA_FIELDS, type SocialMediaField } from './fields';

export const ODOO_TO_PRISMA: Readonly<Record<SocialMediaField, string>> = {
  social_twitter: 'socialTwitter',
  social_facebook: 'socialFacebook',
  social_github: 'socialGithub',
  social_linkedin: 'socialLinkedin',
  social_youtube: 'socialYoutube',
  social_instagram: 'socialInstagram',
  social_tiktok: 'socialTiktok',
  social_discord: 'socialDiscord',
};

export const PRISMA_TO_ODOO: Readonly<Record<string, SocialMediaField>> = {
  socialTwitter: 'social_twitter',
  socialFacebook: 'social_facebook',
  socialGithub: 'social_github',
  socialLinkedin: 'social_linkedin',
  socialYoutube: 'social_youtube',
  socialInstagram: 'social_instagram',
  socialTiktok: 'social_tiktok',
  socialDiscord: 'social_discord',
};

export function toPrismaSocialSidecar(
  values: Readonly<Partial<Record<SocialMediaField, string | null>>>,
): Readonly<Record<string, string | null>> {
  const result: Record<string, string | null> = {};
  for (const field of SOCIAL_MEDIA_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(values, field)) {
      result[ODOO_TO_PRISMA[field]] = values[field] ?? null;
    }
  }
  return result;
}

export function fromPrismaSocialSidecar(
  row: Readonly<Record<string, string | null | undefined>>,
): Readonly<Partial<Record<SocialMediaField, string | null>>> {
  const result: Partial<Record<SocialMediaField, string | null>> = {};
  for (const field of SOCIAL_MEDIA_FIELDS) {
    const prismaKey = ODOO_TO_PRISMA[field];
    if (Object.prototype.hasOwnProperty.call(row, prismaKey)) {
      result[field] = row[prismaKey] ?? null;
    }
  }
  return result;
}
