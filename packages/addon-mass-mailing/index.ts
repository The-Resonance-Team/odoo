// Public entry point: pure ports of Odoo 20 mass_mailing behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, searches, writes, QWeb views, assets, controllers, HTTP and
// translations are not ported; docs/diff/mass_mailing.md maps every method to
// ported, gap or out of scope.

export {
  type SelectionEntry,
  AB_TESTING_WINNER_SELECTION,
  FAILURE_TYPE_SELECTION,
  MAILING_STATE_ORDER,
  MAILING_STATE_SELECTION,
  MAILING_TYPE_SELECTION,
  REPLY_TO_MODE_SELECTION,
  selectionLabel,
  TRACE_STATUS_SELECTION,
} from './lib/fields';

export {
  type PythonLiteral,
  parsePythonLiteral,
  PythonLiteralError,
  pythonRepr,
  pythonTupleRepr,
} from './lib/python-literal';

export {
  type Domain,
  type DomainLeaf,
  computeMailingDomain,
  FALSE_DOMAIN,
  FALLBACK_DOMAIN,
  formatMailingDomain,
  mailingFilterDomainIsChecked,
  mailingFiltersMatchModel,
  orDomains,
  parseMailingDomain,
  parseMailingFilterDomain,
  TRUE_DOMAIN,
} from './lib/domain';

export {
  type EmailFromInput,
  computeAbTestingIsWinnerMailing,
  computeCalendarDateDefaults,
  computeDefaultContactListIds,
  computeEmailFrom,
  computeMailingModelReal,
  computeMailingOnMailingList,
  computeMailingTypeDescription,
  computeMediumIdXmlId,
  computeReplyTo,
  computeReplyToMode,
  computeSourceIdXmlId,
  computeUseExclusionList,
  computeMailServerOnchange,
  computeWarningMessage,
  EMAIL_FROM_WARNING,
  EMAIL_REPLY_TO_MODELS,
  EXCLUSION_LIST_MODELS,
  filterMailingEnabledModels,
  isEmailFromConstraintSatisfied,
  isMailingEnabledModel,
  isTemplateMailingTypeValid,
} from './lib/mailing-model';

export {
  computeCalendarDate,
  computeNextDeparture,
  computeQueueTriggerDates,
  computeScheduleDate,
  planCancel,
  planLaunch,
  planScheduleAction,
  planScheduleWizard,
} from './lib/schedule';

export type {
  CampaignStatistics,
  CampaignStatisticsCounts,
  ContactStatistics,
  ListPercentages,
  MailingStatistics,
  MailStatisticsCounts,
  TraceStatusCounts,
} from './lib/statistics';
export {
  computeCampaignStatistics,
  computeClicksRatio,
  computeContactClicksRatio,
  computeContactStatistics,
  computeListPercentages,
  computeMailingStatistics,
  floatRound,
} from './lib/statistics';

export type {
  AbTestingCampaignValues,
  AbTestingCampaignValuesInput,
  AbTestingRecipientsInput,
  AbTestingWinnerMailing,
  AbTestingWinnerResult,
  MailingCountGroup,
} from './lib/ab-testing';
export {
  AB_TESTING_DESCRIPTION_FIELDS,
  aggregateMailingCounts,
  selectAbTestingWinner,
  computeAbTestingCompleted,
  computeAbTestingSampleCount,
  computeIsAbTestingSent,
  computeTotal,
  getAbTestingWinnerSelection,
  getDefaultAbTestingCampaignValues,
  selectAbTestingRecipients,
} from './lib/ab-testing';

export {
  type LinkTrackerValues,
  computeLinkTrackerValues,
  computeMassMailingContext,
  computeOptOutEmails,
  computeRecipientBaseUrl,
  computeRecipientsCount,
  computeRemainingRecipients,
  computeSeenEmails,
} from './lib/recipients';

export type { MailingRecipientUrlInput, TokenCheckResult } from './lib/links';
export {
  checkMailingEmailToken,
  computeReportUnsubscribeUrl,
  computeTrackingUrl,
  computeUnsubscribeOneclickUrl,
  computeUnsubscribeUrl,
  computeViewUrl,
  constantTimeEquals,
  fetchUserInformation,
  generateMailRecipientToken,
  generateMailingRecipientToken,
  generateMailingReportToken,
  generateScopedToken,
  MAIL_OPEN_TOKEN_SCOPE,
  REPORT_TOKEN_SCOPE,
  urlEncode,
  urlJoin,
} from './lib/links';

export {
  type HrefMatch,
  type OutgoingBodyInput,
  appendContentToHtml,
  applyTraceToShortenedLinks,
  computeOutgoingHeaders,
  filterMailServersForMailing,
  findHrefUrls,
  shouldShortenLinksPostConvert,
  shouldTrackNode,
  prepareOutgoingBody,
  replaceGenericLinks,
  traceShortenedUrl,
  trackingImageHtml,
} from './lib/mail-mail';

export {
  INLINE_IMAGE_RE,
  isHtmlEmpty,
  matchInlineImage,
  MSO_COMMENT_RE,
  unescapeHtmlEntities,
} from './lib/html';

export type {
  ContactCreatePlan,
  ContactCreateValues,
  ContactSubscriptionLike,
  ListCommand,
  OptOutSearchPlan,
} from './lib/contacts';
export {
  computeDefaultSubscriptionCommands,
  computeName,
  computeOptOut,
  getContextActiveListId,
  normalizeListIdsCommands,
  planContactCreate,
  planOptOutSearch,
} from './lib/contacts';

export type { MailingContactFieldValues, PartnerLike } from './lib/partner-matching';
export {
  compareTuples,
  fromPartnersGetCreateVals,
  getMatchUniqueFieldNames,
  getSortKey,
  isPartnerCompatible,
  matchingKeys,
  selectBestMailingContact,
} from './lib/partner-matching';

export type { ContactPair, ExistingContact, ImportPlan } from './lib/import';
export {
  importSummaryMessage,
  NO_CONTACTS_IMPORTED_MESSAGE,
  NO_VALID_EMAIL_MESSAGE,
  parseContactFromEmail,
  parseContactTuples,
  planContactImport,
  splitAddressPairs,
  TOO_MANY_EMAILS_MESSAGE,
} from './lib/import';

export type {
  MailValuesLike,
  MailingValues,
  MailingValuesInput,
  TraceValues,
} from './lib/composer';
export {
  computeInvalidEmailState,
  EMAIL_RE,
  incorrectAddressesMessage,
  isMassMailing,
  parseTestRecipients,
  partitionCanceledMailValues,
  prepareMailingValues,
  prepareTraceValues,
  shouldGenerateMailNotifications,
  testMailingSubject,
} from './lib/composer';

export type {
  SubscriptionListInfo,
  SubscriptionLike,
  SubscriptionSwitchPlan,
  SubscriptionValues,
} from './lib/subscription';
export {
  computeContactToListMessage,
  computeOptOutDatetime,
  noContactDetailsMessage,
  normalizeSubscriptionValues,
  partitionSubscriptionLists,
  planContactListAdd,
  planSubscriptionSwitch,
  subscriptionUpdateMessage,
  unsubscribedListName,
} from './lib/subscription';

export {
  type MessageNewTraceDefaults,
  type StatisticsActionPlan,
  clickTraceActions,
  computeDefaultSubtype,
  computeMailMailIdInt,
  computeMessageNewTraceDefaults,
  computeTraceDisplayName,
  computeTraceStatusFromMailOutcome,
  contactSideEffectsForTraceUpdate,
  extractMessageIds,
  isRetryableTrace,
  isValidTraceResId,
  MESSAGE_POST_MAILING_OFF_CONTEXT,
  planOpenedUpdate,
  planStatisticsAction,
  prepareClickValues,
  retryFailedTraceDomain,
  shouldAutoBlacklist,
} from './lib/traces';

export {
  computeListDisplayName,
  computeMailingListDefaultDomain,
  sortMailingListsForMerge,
} from './lib/mailing-list';

export {
  type MailingSnippetInfo,
  type SocialLinks,
  computeMailingSnippetInfo,
  getSocialMediaLinks,
  invalidSocialLinkKeys,
  SOCIAL_MEDIA_FIELDS,
} from './lib/social';

export {
  type FloatFormatOptions,
  computeFilterDomainTif,
  formatFixedDecimals,
  formatFloat,
  formatFullRangePercentage,
  GOOGLE_FONTS,
  googleFontsUrl,
  insertThousandsSep,
  roundDecimals,
  roundPrecision,
} from './lib/web';
