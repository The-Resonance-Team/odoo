// Public entry point: pure ports of Odoo 20 portal_rating behavior.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// routes, ORM reads/writes, access checks, format_datetime, the bus, views and
// frontend assets are not ported; docs/diff/portal_rating.md maps every method
// to ported, gap or out of scope.

export { computeFrontendTranslationModules } from './lib/ir-http';

export type { Domain, DomainLeaf } from './lib/thread';
export { extendPortalMessageFetchDomain } from './lib/thread';

export type {
  FormattedPublisherRating,
  PortalRatingMessageRef,
  PublisherRatingInput,
} from './lib/mail-message';
export {
  applyPortalRatingToMessageValues,
  computePortalRatingFormatPropertiesNames,
  formatPublisherRating,
  PORTAL_RATING_FORMAT_PROPERTIES,
} from './lib/mail-message';

export type {
  ModelWriteAccess,
  PublisherSyncContext,
  PublisherSyncValues,
} from './lib/rating-rating';
export {
  decidePublisherAccess,
  hasPublisherComment,
  PUBLISHER_COMMENT_ACCESS_ERROR,
  publisherAccessAllowedByEditorGroup,
  synchronizePublisherValues,
} from './lib/rating-rating';
