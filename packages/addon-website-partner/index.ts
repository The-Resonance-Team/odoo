// Public entry point: pure ports of Odoo 20 website_partner behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, controllers, views, data records and translations are not ported;
// docs/diff/website_partner.md maps every method to ported or gap.

export type { PartnerWebsiteField, PartnerWebsiteFieldType } from './lib/fields';
export {
  IS_PUBLISHED_FIELD,
  PARTNERS_PATH,
  PARTNER_MODEL_INHERITS,
  PARTNER_WEBSITE_FIELDS,
  partnerPath,
  partnerWebsiteUrl,
  RES_PARTNER_MODEL,
} from './lib/fields';

export type {
  PartnerSubtypeRecord,
  PartnerTrackingSubtype,
  PartnerTrackingSubtypeInput,
} from './lib/tracking';
export {
  PARTNER_PUBLISHED_SUBTYPE_XMLID,
  PARTNER_SUBTYPE_RECORDS,
  PARTNER_UNPUBLISHED_SUBTYPE_XMLID,
  partnerTrackingSubtype,
} from './lib/tracking';

export type {
  BreadcrumbItem,
  JsonLd,
  PartnerBreadcrumbInput,
  PartnerJsonldAppend,
  PartnerJsonldAppendInput,
  PartnerJsonldInput,
  ResellersCollection,
} from './lib/jsonld';
export {
  buildProfilePageJsonldVals,
  FIND_RESELLERS_LABEL,
  getPartnerBreadcrumbItems,
  planPartnerJsonldAppend,
  preparePartnerJsonldVals,
  RESELLERS_COLLECTION,
} from './lib/jsonld';

export type {
  PartnerDetailDecision,
  PartnerDetailInput,
  PartnerDetailValues,
} from './lib/controller';
export { decidePartnerDetail, PARTNER_PAGE_TEMPLATE, partnerDetailValues } from './lib/controller';

export type { WebsiteMetaI18nRequest } from './lib/meta';
export { delegateWebsiteMetaI18nValue } from './lib/meta';
