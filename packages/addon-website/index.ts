// Public entry point: the pure ports of the Odoo 20 `website` addon core:
// URL and page-path computation, menu tree building and resolution, SEO and
// metadata values, visitor/language/request decisions, configuration
// defaults, theme/view selection, sitemap enumeration and search helpers.
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// routing, ORM writes, mail and asset rendering are not ported;
// docs/diff/website.md maps every method to ported, gap or out of scope.

export type { DomainLeaf } from './lib/domain';
export { escapeLikeValue, escapeRegExp, ilikeMatch, websiteDomain } from './lib/domain';

export type { ParsedUrl } from './lib/urls';
export {
  canonicalPath,
  containsDotSegments,
  decodeQuery,
  getBaseDomain,
  getUniquePath,
  idnaUrl,
  isCanonicalUrl,
  isIndexableUrl,
  isWithinPath,
  normalizeDomainUrl,
  normalizeHomepageUrl,
  normalizeUrlForUniquePath,
  parseUrl,
  urlJoin,
  urlUnsplit,
  validateHomepageUrl,
} from './lib/urls';

export {
  getCdnUrl,
  getClientActionUrl,
  getPlausibleShareUrl,
  imageUrl,
  parsePlausibleShareUrl,
} from './lib/resource-urls';

export type { MenuLookup, PageInfo, PageInfoRecord, PageRecord } from './lib/page';
export {
  computeIsHomepage,
  computeIsHomepagePage,
  computeIsHomepageProperties,
  computeParentIds,
  getMenuDomain,
  getMenuLookup,
  getMostSpecificPages,
  getUniqueKey,
  matchPageInfo,
  planHomepageUpdate,
  planUrlUpdate,
  shouldServePage,
} from './lib/page';

export type { MenuNode, MenuTreeEntry, MenuUrlResolution, MenuUrlSearchDecision } from './lib/menu';
export {
  buildMenuTree,
  cleanMenuUrl,
  computeMenuUrl,
  isMenuActive,
  resolveMenuUrlInput,
  searchMenuUrl,
} from './lib/menu';

export type { MenuHierarchyError, MenuVisibilityInput } from './lib/menu-rules';
export {
  computeMenuDisplayName,
  computeMenuVisible,
  hasMegaMenuBranding,
  isMenuCacheDisabled,
  planMegaMenuWrite,
  validateMenuHierarchy,
} from './lib/menu-rules';

export type { WebsiteMeta, WebsiteMetaDefaults } from './lib/seo';
export {
  buildBreadcrumbJsonld,
  buildJsonld,
  buildPostalAddressJsonld,
  computeIsSeoOptimized,
  defaultWebsiteMeta,
  getWebsiteMeta,
  getWebsiteMetaI18nValue,
  prepareOrganizationJsonld,
  renderJsonld,
  stripUrlOrigin,
  toIsoDatetime,
} from './lib/seo';

export {
  checkForMessageComposer,
  computePartnerId,
  computeTimeStatistics,
  getAccessToken,
  getVisitorTimezone,
  inactiveVisitorsDomain,
  prepareMessageComposerContext,
  pythonRepr,
  shouldIncrementVisitCount,
} from './lib/visitor';

export type { FrontendLang } from './lib/language';
export {
  assignHreflangs,
  defaultLanguage,
  onchangeLanguageIds,
  resConfigOnchangeLanguageIds,
} from './lib/language';

export type { CookieDecision } from './lib/request';
export {
  getCurrentWebsiteId,
  getDefaultLang,
  getPublicUserForAuth,
  isAllowedCookie,
  isPublicUser,
} from './lib/request';

export { DEFAULT_BLOCKED_THIRD_PARTY_DOMAINS } from './lib/blocked-domains';

export {
  DEFAULT_CDN_FILTERS,
  DEFAULT_PLAUSIBLE_SCRIPT_URL,
  DEFAULT_PLAUSIBLE_SERVER,
  DEFAULT_VISITOR_LIVE_DAYS,
  HEADER_SEARCH_DEFAULTS,
  SITEMAP_CACHE_HOURS,
  SITEMAP_LOC_PER_FILE,
  WEBSITE_TYPE_MODULES,
  allConsentsGranted,
  authSignupUninvited,
  isTrackingEnabled,
} from './lib/config';

export {
  computeBlockedThirdPartyDomains,
  getBlockedIframeContainersClasses,
  getBlockedThirdPartyDomainsList,
  getHostname,
  isTagClassesWatchlisted,
  isTagDomainsWatchlisted,
  removeThirdPartyTrackers,
  shouldRemoveThirdPartyTrackers,
} from './lib/trackers';

export type { VisibilityDecision } from './lib/theme';
export {
  enableViewTargets,
  getDefaultLangCode,
  getTemplateDomain,
  getTemplateOrder,
  handleVisibility,
  setPageOptionTarget,
  toggleAssetDecision,
  toggleViewDecision,
  validateFeatureSelection,
} from './lib/theme';

export type { SitemapDomain, SitemapPageEntry } from './lib/sitemap';
export {
  controllerUrlMatches,
  fnmatch,
  isReachableMenu,
  isRuleEnumerable,
  isSitemapCacheValid,
  normalizeSitemapUrl,
  pageSitemapEntry,
  planSitemapChunks,
  roundHalfEven,
  sitemapBaseUrl,
  sitemapIndexLoc,
  sitemapPriority,
  sitemapQs2dom,
} from './lib/sitemap';

export type { PageSearchAccess, SearchStrategy } from './lib/search';
export {
  distance,
  findSearchMatches,
  headerSearchScope,
  isPageSearchCandidate,
  matchesPageSearch,
  pageSearchAccess,
  searchMatchingThreshold,
  searchStrategy,
  similarityScore,
  splitForHighlight,
  websitePageSearchDetail,
  websiteSearchDomain,
} from './lib/search';

export {
  checkPublishWrite,
  computeCanPublishProperties,
  computeIsPublishedProperties,
  computeWebsitePublished,
  defaultIsPublished,
  finalizePublicationWrite,
  isIrUiViewPublished,
  isIrUiViewUnpublished,
  planPublishCreate,
  planPublishWrite,
  planVisibilityWrite,
  searchWebsitePublishedDomain,
  shouldFinalizePublication,
  websitePublishButtonValue,
} from './lib/publication';

export type { RewriteError } from './lib/rewrite';
export {
  computeIsUrlFromExist,
  computeRewriteDisplayName,
  defaultRedirectType,
  findServedRedirect,
  generateRewriteName,
  rewriteNeedsRoutingInvalidation,
  validateRewrite,
} from './lib/rewrite';
