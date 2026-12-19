// Public entry point: pure ports of Odoo 20 website_event behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website-event.md maps every method to ported, gap or out of
// scope. The ORM, controllers, mail, assets and the website page editor are
// not ported.

export type { Domain, DomainLeaf } from './lib/domain';

export type { CollectionItem, CollectionpageInput, PostalAddressInput } from './lib/jsonld';
export {
  buildCollectionpageJsonldVals,
  buildPostalAddressJsonldVals,
  toIsoDatetime,
} from './lib/jsonld';

export type { RecordSlugInput } from './lib/slug';
export { recordSlug, slugifyOne } from './lib/slug';

export { quotePlus, urlEncode, urlJoin } from './lib/urls';

export {
  addMonths,
  formatNaiveDatetime,
  utcCalendarDate,
  wallClockInTimeZone,
  wallToUtc,
} from './lib/time-zone';

export { textFromHtml } from './lib/html';

export type {
  EventRegisterUrlValues,
  EventShareUrlValues,
  IsParticipatingInput,
  ParticipationDomainInput,
  TimeData,
  TimeDataValues,
  TrackingSubtype,
  TrackingSubtypeValues,
  VisibleOnWebsiteValues,
  WebsiteIdCheckValues,
  WebsiteMenuData,
  WebsiteMenuValues,
  WebsiteUrlValues,
  WebsiteVisibility,
} from './lib/event-web';
export {
  buildParticipationDomain,
  checkWebsiteId,
  computeCommunityMenu,
  computeEventRegisterUrl,
  computeEventShareUrl,
  computeIsParticipating,
  computeIsVisibleOnWebsite,
  computeTimeData,
  computeWebsiteMenu,
  computeWebsiteMenuData,
  computeWebsiteUrl,
  searchIsParticipating,
  searchIsVisibleOnWebsite,
  selectTrackingSubtype,
} from './lib/event-web';

export type {
  EventMenuUpdate,
  MenuStateEvent,
  MenuStateSplit,
  MenusStateByField,
  MenusUpdateInput,
  MenuUnlinkInput,
  MenuUnlinkPlan,
  MenuUpdateField,
  WebsiteEventMenuRef,
  WebsiteMenuEntry,
  WebsiteMenuType,
} from './lib/event-menu';
export {
  getMenusUpdateByField,
  getWebsiteMenuEntries,
  MENU_TYPE_FIELD_MATCHING,
  MENU_UPDATE_FIELDS,
  planMenuUnlink,
  splitMenusStateByField,
} from './lib/event-menu';

export type {
  CopiedEventMenuValues,
  CopiedEventMenuValuesInput,
  EventMenuOwner,
  EventPageViewKeyInput,
  NewMenuPageUrlInput,
  NewMenuPlan,
  NewMenuPlanInput,
  SavedMenuGroup,
  WebsiteMenuSaveEntry,
} from './lib/event-menu-page';
export {
  buildNewMenuPageUrl,
  computeCopiedEventMenuValues,
  computeEventPageViewKey,
  groupNewMenusByParent,
  planNewEventMenus,
} from './lib/event-menu-page';

export type {
  BreadcrumbInput,
  BreadcrumbItem,
  JsonldDictInput,
  JsonldEventInput,
  JsonldOrganizer,
  JsonldTicketInput,
  OfferValuesInput,
} from './lib/event-jsonld';
export {
  buildOfferJsonldVals,
  getBreadcrumbItems,
  getJsonldDict,
  getTicketOfferJsonlds,
  prepareJsonldVals,
} from './lib/event-jsonld';

export type {
  EventResourceInput,
  EventResourceSlot,
  EventResourceUrls,
  IcsDescriptionInput,
} from './lib/event-ics';
export {
  getEventResourceUrls,
  getIcsDescription,
  GOOGLE_CALENDAR_URL,
  shorten,
} from './lib/event-ics';

export type { WebsiteMeta, WebsiteMetaInput } from './lib/event-meta';
export {
  coverImageFromProperties,
  DEFAULT_EVENT_COVER_PROPERTIES,
  defaultCoverProperties,
  defaultWebsiteMeta,
  imageUrlFromCoverProperties,
} from './lib/event-meta';

export type {
  EventSearchDetail,
  EventSearchDetailInput,
  SearchBuildDatesInput,
  SearchDateFilter,
  SearchMapping,
  SearchResultData,
  SearchResultEvent,
  SearchTagRef,
} from './lib/event-search';
export {
  renderSearchResults,
  resolveSearchTagIds,
  searchBuildDates,
  searchGetDetail,
} from './lib/event-search';

export type {
  VisitorDisplayNameInput,
  VisitorEmailPhone,
  VisitorEmailPhoneInput,
  VisitorMergePlan,
  VisitorMergePlanInput,
  VisitorRegistrationRef,
  VisitorStatistics,
  VisitorStatisticsInput,
} from './lib/website-visitor';
export {
  computeEmailPhone,
  computeEventRegisteredIds,
  computeEventRegistrationCount,
  computeEventStatistics,
  computeVisitorDisplayName,
  inactiveVisitorsDomain,
  planVisitorMerge,
  searchEventRegisteredIds,
  UnsupportedVisitorSearchError,
} from './lib/website-visitor';

export type {
  FilterOpenSlotsInput,
  OpenSlotCandidate,
  OpenSlotTicket,
} from './lib/event-slot-open';
export { filterOpenSlots } from './lib/event-slot-open';

export type {
  ControllerSuggestion,
  CtaData,
  CtaDataInput,
  EventPageTemplateInput,
  RegistrationBaseUrlInput,
  SearchDetailsInput,
  SearchScope,
} from './lib/website';
export {
  appendEventSearchDetail,
  computeEventTypeCommunityMenu,
  defaultEventTagWebsiteId,
  defaultTagCategoryIsPublished,
  getCtaData,
  getSearchScopes,
  getSuggestedControllers,
  getWebsiteRegistrationAllowedFields,
  isEventPageTemplate,
  registrationBaseUrl,
  WEBSITE_REGISTRATION_ALLOWED_FIELDS,
} from './lib/website';

export type {
  EventSample,
  HardcodedSampleInput,
  SnippetFilterDefaultsInput,
} from './lib/website-snippet-filter';
export {
  defaultSnippetFilterFieldNames,
  getHardcodedEventSamples,
} from './lib/website-snippet-filter';
