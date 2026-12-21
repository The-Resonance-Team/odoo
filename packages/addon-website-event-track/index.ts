// Public entry point: pure ports of Odoo 20 website_event_track behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website-event-track.md maps every method to ported, gap or out of
// scope. The ORM, controllers, views, assets, mail and website page editor are
// not ported; pure decisions and payload builders are.

export type { Domain, DomainLeaf, DomainOperator } from './lib/domain';
export { andDomains } from './lib/domain';

export { escapeHtml, htmlToInnerContent, isHtmlEmpty, shorten, unescapeHtml } from './lib/text';
export { urlEncode, urlJoin } from './lib/urls';
export type { CalendarDay, ZonedParts } from './lib/time-zone';
export {
  calendarDayInTimeZone,
  daysBetween,
  nextDay,
  timeZoneOffsetMs,
  zonedParts,
  zonedWallTimeToUtc,
} from './lib/time-zone';

export type { SpeakerFieldInput, SpeakerPartner, TagLineInput } from './lib/speaker';
export {
  computeContactEmail,
  computeContactPhone,
  computePartnerBiography,
  computePartnerCompanyName,
  computePartnerEmail,
  computePartnerFunction,
  computePartnerImage,
  computePartnerName,
  computePartnerPhone,
  computePartnerTagLine,
} from './lib/speaker';

export type {
  CtaTimeData,
  CtaTimeInput,
  OneDayInput,
  TrackDateInput,
  TrackDateValues,
  TrackTimeData,
  TrackTimeInput,
} from './lib/track-time';
export {
  computeCtaTimeData,
  computeTrackDate,
  computeTrackEndDate,
  computeTrackIsOneDay,
  computeTrackTimeData,
  inverseTrackDate,
  inverseTrackEndDate,
  planTrackDateValues,
} from './lib/track-time';

export type {
  AgendaVisibilityInput,
  FullyAccessibleInput,
  KanbanLegend,
  KanbanStateLabelInput,
  SynchronizeStageInput,
} from './lib/track-stage';
export {
  computeIsFullyAccessible,
  computeIsVisibleInAgenda,
  computeKanbanStateLabel,
  defaultStageId,
  EVENT_TRACK_STAGE_DEFAULTS,
  resetKanbanStateOnStageChange,
  synchronizeWithStage,
} from './lib/track-stage';

export type { EventTrackVisitorsPlan, TrackVisitorEntry } from './lib/track-visitors';
export {
  computeTrackVisitorPartnerId,
  planEventTrackVisitors,
  trackVisitorDomain,
} from './lib/track-visitors';

export type {
  IsReminderOnInput,
  ReminderEmailError,
  ReminderEmailValidationInput,
  ReminderToggleInput,
  ReminderTogglePlan,
  ReminderTrack,
  TrackVisitorRow,
  WishlistSearchPlan,
  WishlistVisitorValues,
} from './lib/track-wishlist';
export {
  computeIsReminderOn,
  computeWishlistVisitorIds,
  planTrackReminderToggle,
  searchWishlistVisitorIds,
  UnsupportedWishlistSearchError,
  validateReminderEmail,
} from './lib/track-wishlist';

export type {
  SearchMappingField,
  SearchTag,
  SearchTagGroup,
  TrackSearchDetail,
} from './lib/track-search';
export {
  buildTagSearchDomain,
  getEventTracksAgendaDomain,
  getEventTracksDomain,
  groupSearchTags,
  parseSearchTags,
  searchGetDetail,
} from './lib/track-search';

export type { RandomInt, SuggestionCurrent, SuggestionTrack } from './lib/track-suggestions';
export {
  compareTrackSuggestions,
  defaultRandomInt,
  rankTrackSuggestions,
  trackSuggestionDomain,
  trackSuggestionSortKey,
} from './lib/track-suggestions';

export type {
  IcsTrackValues,
  ReminderDates,
  TrackCalendarUrls,
  TrackCalendarUrlsInput,
} from './lib/track-calendar';
export {
  formatCalendarParam,
  getIcsTrackValues,
  getTrackCalendarDescription,
  getTrackCalendarReminderDates,
  getTrackCalendarReminderTimesWarning,
  getTrackCalendarUrls,
  GOOGLE_CALENDAR_URL,
} from './lib/track-calendar';

export type {
  JsonldPerformer,
  PerformerTrack,
  TrackCountInput,
  TrackTag,
  WebsiteTrackInput,
  WebsiteTrackProposalInput,
} from './lib/event-config';
export {
  computeTrackCount,
  computeTracksTagIds,
  computeWebsiteTrack,
  computeWebsiteTrackMenuData,
  computeWebsiteTrackProposal,
  defaultTrackTagColor,
  hasPublishedTrack,
  prepareJsonldPerformers,
} from './lib/event-config';

export type {
  EventMenuUpdate,
  MenuType,
  WebsiteEventMenuRef,
  WebsiteMenuEntry,
  WebsiteMenuUpdate,
} from './lib/event-menu';
export {
  getMenuTypeFieldMatching,
  getMenuUpdateFields,
  getWebsiteMenuEntries,
  planCopiedEventMenus,
  planMenuUnlink,
  planWebsiteMenuUpdates,
} from './lib/event-menu';

export type { Webmanifest, WebmanifestIcon } from './lib/website';
export {
  appendTrackSearchDetail,
  buildWebmanifest,
  checkEventsAppName,
  computeEventsAppName,
  EventsAppNameError,
  WEBMANIFEST_ICON_SIZES,
} from './lib/website';

export type {
  VisitorMergePlan,
  VisitorWishlistSearchPlan,
  WishlistedTrackValues,
  WishlistedTrackVisitorRow,
} from './lib/website-visitor';
export {
  UnsupportedVisitorWishlistSearchError,
  computeEventTrackWishlistedIds,
  inactiveVisitorsDomain,
  planVisitorMerge,
  searchEventTrackWishlistedIds,
} from './lib/website-visitor';

export type {
  EventTimeData,
  LocationDisplaySchedule,
  LocationLiveStatus,
  LocationTrack,
} from './lib/location-display';
export { getEventTimeData, getLocationDisplaySchedule } from './lib/location-display';

export {
  computeLocationDisplayUrl,
  computeTrackWebsiteUrl,
  computeWebsiteImageUrl,
} from './lib/track-urls';
