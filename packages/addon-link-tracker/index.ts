// Public entry point: pure ports of Odoo 20 link_tracker behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, DML, controllers, views, assets and translations are not ported;
// docs/diff/link_tracker.md maps every method to ported, gap or out of scope.

export type { LinkTrackerErrorCode } from './lib/errors';
export { LinkTrackerError } from './lib/errors';

export type { LinkTrackerUniqueField } from './lib/fields';
export { LINK_TRACKER_MIN_CODE_LENGTH, LINK_TRACKER_UNIQUE_FIELDS } from './lib/fields';

export type { QueryPair, SplitUrl } from './lib/url';
export {
  absoluteUrl,
  encodeQuery,
  joinUrl,
  parseQuery,
  qrcodeDownloadUrl,
  quotePlus,
  setQueryParam,
  shortUrl,
  shortUrlHost,
  splitUrl,
  unparseUrl,
  unquotePlus,
  validateUrl,
} from './lib/url';

export type { RedirectedUrlInput, TrackingFieldValue, TrackingValue } from './lib/redirect';
export { computeRedirectedUrl } from './lib/redirect';

export type {
  RecentLinksPlan,
  TrackerCreateOptions,
  TrackerUniqueKey,
  TrackerUnicityValues,
  TrackerVals,
  UnicityCheckPlan,
} from './lib/link-tracker';
export {
  latestCodeRecord,
  planRecentLinks,
  planTrackerCreate,
  planUnicityCheck,
  shortUrlSearchCodes,
  titleFromPreview,
  trackerUniqueKey,
} from './lib/link-tracker';

export type {
  SearchOrCreatePlan,
  TrackerDomainCondition,
  TrackerKey,
  TrackerKeyValue,
  TrackerRecord,
  TrackerStore,
} from './lib/search-or-create';
export {
  planSearchOrCreate,
  planTrackerCreations,
  resolveSearchOrCreate,
  searchOrCreateTrackers,
  serializeTrackerKey,
  trackerKey,
  trackerKeyDomain,
} from './lib/search-or-create';

export type { RandomCodeSource } from './lib/codes';
export { getRandomCodeStrings } from './lib/codes';

export type { ReadGroupCount, TrackClickInput } from './lib/click';
export { countsForRecordIds, prepareClickValues, shouldTrackClick } from './lib/click';

export type {
  FoundLink,
  HtmlComment,
  HtmlElement,
  HtmlNode,
  LinkOptions,
  ShortenLinkAssignment,
  ShortenLinksOptions,
} from './lib/html';
export {
  findLinksWithUrlsAndLabels,
  getLabelFromElements,
  isHtmlComment,
  MAX_LABEL_LENGTH,
  planShortenLinks,
} from './lib/html';

export type { ShortenLinksTextOptions, TextUrlFilterOptions } from './lib/text-links';
export {
  findTextUrls,
  htmlUnescape,
  planShortenLinksText,
  shouldShortenTextUrl,
  TEXT_URL_ALLOWED_GROUP,
  TEXT_URL_REGEX_SOURCE,
  textUrlReplace,
} from './lib/text-links';
