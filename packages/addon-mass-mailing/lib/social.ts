// Pure ports of the res.company social-link helpers used by the mailing
// snippet builder.
// Source: odoo-old/addons/mass_mailing/models/res_company.py
//   _get_social_media_links :13-23
//   update_social_links    :25-41
//   get_mailing_snippet_info :43-53
// The write and the UserError stay with the caller.

/** Social media link fields, in source order (res_company.py:13-23). */
export const SOCIAL_MEDIA_FIELDS: readonly string[] = [
  'social_facebook',
  'social_linkedin',
  'social_twitter',
  'social_instagram',
  'social_tiktok',
  'social_youtube',
  'social_github',
  'social_discord',
];

export type SocialLinks = Readonly<Record<string, unknown>>;

/** `_get_social_media_links` (res_company.py:13-23): field name to value. */
export function getSocialMediaLinks(company: SocialLinks): Record<string, string | false | null> {
  const links: Record<string, string | false | null> = {};
  for (const field of SOCIAL_MEDIA_FIELDS) {
    links[field] = (company[field] as string | false | null | undefined) ?? false;
  }
  return links;
}

/**
 * `update_social_links` validation (res_company.py:25-41): keys that are not
 * social link fields, which Odoo rejects with a UserError.
 */
export function invalidSocialLinkKeys(keys: readonly string[]): string[] {
  return keys.filter((key) => !SOCIAL_MEDIA_FIELDS.includes(key));
}

export interface MailingSnippetInfo {
  readonly has_logo: boolean;
  readonly website: string | false | null;
  readonly email: string | false | null;
  readonly contact_address: string | false | null;
  readonly display_address: string | false | null;
  readonly social_links: Record<string, string | false | null>;
}

/** `get_mailing_snippet_info` (res_company.py:43-53). */
export function computeMailingSnippetInfo(
  company: SocialLinks & {
    logo: unknown;
    website: string | false | null;
    email: string | false | null;
    contactAddress: string | false | null;
    displayAddress: string | false | null;
  },
): MailingSnippetInfo {
  return {
    has_logo: Boolean(company.logo),
    website: company.website ?? false,
    email: company.email ?? false,
    contact_address: company.contactAddress ?? false,
    display_address: company.displayAddress ?? false,
    social_links: getSocialMediaLinks(company),
  };
}
