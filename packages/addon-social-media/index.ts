// Public entry point: pure ports of Odoo 20 social_media behavior (field lists,
// social link helpers, URL helpers and sidecar mapping). Implementation lives
// in lib/ and is private (packages/README.md).

export type { SocialMediaField, SocialMediaPlatform } from './lib/fields';
export {
  SOCIAL_FIELDS,
  SOCIAL_MEDIA_FIELD_NAMES,
  SOCIAL_MEDIA_FIELDS,
  SOCIAL_MEDIA_LABELS,
  SOCIAL_MEDIA_PLATFORMS,
  SOCIAL_PLATFORMS,
  FIELD_TO_PLATFORM,
  PLATFORM_TO_FIELD,
  fieldToPlatform,
  isSocialMediaField,
  isSocialMediaPlatform,
  platformToField,
} from './lib/fields';

export type {
  CompanySocialValues,
  MailingSnippetInfo,
  PartnerAddressValues,
  SocialMediaLinks,
} from './lib/social-links';
export {
  authorizedSocialLinkKeys,
  getMailingSnippetInfo,
  getSocialLinks,
  get_social_media_links,
  getSocialMediaLinks,
  planSocialLinkUpdate,
  updateSocialLinks,
  validateSocialLinkKeys,
} from './lib/social-links';

export type { AssociatedSocialMedia, SocialMediaInfo } from './lib/url';
export {
  DEFAULT_ARIA_LABEL,
  SOCIAL_MEDIA_INFO,
  addHttpsIfNeeded,
  extractSocialMediaName,
  getAssociatedSocialMedia,
  removeSocialMediaClasses,
  socialMediaInfo,
} from './lib/url';

export {
  ODOO_TO_PRISMA,
  PRISMA_TO_ODOO,
  fromPrismaSocialSidecar,
  toPrismaSocialSidecar,
} from './lib/sidecar';
