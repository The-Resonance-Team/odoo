// Pure port of the Odoo 20 `social_media` addon: the social media fields
// declared on `res.company` (models/res_company.py) and their platform/field
// mapping used by mass_mailing and website social link helpers.
//
// Source: odoo-old/addons/social_media/models/res_company.py:8-15;
//         odoo-old/addons/mass_mailing/models/res_company.py:8-20.

/** The platform keys used by website/mass_mailing social media snippets. */
export const SOCIAL_MEDIA_PLATFORMS = [
  'twitter',
  'facebook',
  'github',
  'linkedin',
  'youtube',
  'instagram',
  'tiktok',
  'discord',
] as const;

export type SocialMediaPlatform = (typeof SOCIAL_MEDIA_PLATFORMS)[number];

/** The Odoo field names declared by the social_media addon. */
export const SOCIAL_MEDIA_FIELDS = [
  'social_twitter',
  'social_facebook',
  'social_github',
  'social_linkedin',
  'social_youtube',
  'social_instagram',
  'social_tiktok',
  'social_discord',
] as const;

export type SocialMediaField = (typeof SOCIAL_MEDIA_FIELDS)[number];

/** Odoo field string labels from res_company.py. */
export const SOCIAL_MEDIA_LABELS: Readonly<Record<SocialMediaField, string>> = {
  social_twitter: 'X Account',
  social_facebook: 'Facebook Account',
  social_github: 'GitHub Account',
  social_linkedin: 'LinkedIn Account',
  social_youtube: 'Youtube Account',
  social_instagram: 'Instagram Account',
  social_tiktok: 'TikTok Account',
  social_discord: 'Discord Account',
};

/** Platform -> Odoo field name. */
export const PLATFORM_TO_FIELD: Readonly<Record<SocialMediaPlatform, SocialMediaField>> = {
  twitter: 'social_twitter',
  facebook: 'social_facebook',
  github: 'social_github',
  linkedin: 'social_linkedin',
  youtube: 'social_youtube',
  instagram: 'social_instagram',
  tiktok: 'social_tiktok',
  discord: 'social_discord',
};

/** Odoo field name -> platform. */
export const FIELD_TO_PLATFORM: Readonly<Record<SocialMediaField, SocialMediaPlatform>> = {
  social_twitter: 'twitter',
  social_facebook: 'facebook',
  social_github: 'github',
  social_linkedin: 'linkedin',
  social_youtube: 'youtube',
  social_instagram: 'instagram',
  social_tiktok: 'tiktok',
  social_discord: 'discord',
};

/** Whether a value is one of the social media field names. */
export function isSocialMediaField(value: string): value is SocialMediaField {
  return (SOCIAL_MEDIA_FIELDS as readonly string[]).includes(value);
}

/** Whether a value is one of the social media platforms. */
export function isSocialMediaPlatform(value: string): value is SocialMediaPlatform {
  return (SOCIAL_MEDIA_PLATFORMS as readonly string[]).includes(value);
}

/** Map a platform to its Odoo field name. */
export function platformToField(platform: SocialMediaPlatform): SocialMediaField {
  return PLATFORM_TO_FIELD[platform];
}

/** Map an Odoo field name to its platform. */
export function fieldToPlatform(field: SocialMediaField): SocialMediaPlatform {
  return FIELD_TO_PLATFORM[field];
}

// Aliases for alternate naming.
export const SOCIAL_FIELDS = SOCIAL_MEDIA_FIELDS;
export const SOCIAL_PLATFORMS = SOCIAL_MEDIA_PLATFORMS;
export const SOCIAL_MEDIA_FIELD_NAMES = SOCIAL_MEDIA_FIELDS;
