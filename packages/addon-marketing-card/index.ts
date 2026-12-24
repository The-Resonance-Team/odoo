// Public entry point: pure ports of Odoo 20 marketing_card behavior.
// Implementation lives in lib/ and is private (packages/README.md). ORM
// wiring, DML, views, assets, controllers and translations are not ported;
// docs/diff/marketing_card.md maps every method to ported, gap or out of scope.

// card.template constants (card_template.py)
export {
  CARD_TEMPLATE_COLOR_DEFAULTS,
  TEMPLATE_DIMENSIONS,
  TEMPLATE_RATIO,
} from './lib/card-template';

// card.card defaults, constraint and URL helpers (card_card.py)
export type {
  CardDisplayNameGroup,
  CardDisplayNameInput,
  CardDisplayNamePlan,
  CardIdentity,
  CardShareStatus,
  ShareStatus,
} from './lib/card-card';
export {
  CARD_CARD_DEFAULTS,
  CARD_IMAGE_CLEANUP_INTERVAL_DEFAULT_DAYS,
  CARD_IMAGE_CLEANUP_INTERVAL_PARAM,
  CARD_UNIQUE_KEY_FIELDS,
  CARD_UNIQUE_KEY_MESSAGE,
  SHARE_STATUS_SELECTION,
  cardGcCutoff,
  cardIdentity,
  cardImagePath,
  cardPath,
  cardRedirectPath,
  planDisplayNameCompute,
  previewCardLang,
} from './lib/card-card';

// card.campaign computes, checks and plans (card_campaign.py)
export type {
  CampaignLinkTrackerInput,
  CardCampaignDefaultValues,
  CampaignLinkTrackerValues,
  CardStats,
  CardStatsInput,
  ModelChangeCheckInput,
  ModelOnchangeInput,
  ModelOnchangePlan,
  ModelSelectionEntry,
  TargetUrlPlaceholderKind,
} from './lib/card-campaign';
export {
  CARD_CAMPAIGN_DEFAULTS,
  CARD_CAMPAIGN_DEFAULT_TEXTS,
  CARD_MODEL_DEPENDENT_FIELDS,
  CARD_RENDER_BATCH_SIZE,
  CARD_TARGET_MODELS,
  campaignResModel,
  canRenderCardImage,
  cardCampaignDefaults,
  cardCampaignTargetUrl,
  cardRecordUrl,
  cardTargetModelSelection,
  cardUrlFromResId,
  checkModelChangeWithCards,
  computeCardStats,
  countMailingsByCampaign,
  missingCardResIds,
  planCampaignLinkTracker,
  planModelOnchange,
  targetUrlPlaceholderKind,
} from './lib/card-campaign';

// card.campaign render fields and dynamic values (card_campaign.py)
export type {
  CardElementName,
  CardElementSource,
  CardTextElementInput,
  CardTextElementsInput,
} from './lib/card-render';
export {
  CARD_RENDER_FIELDS,
  CARD_TEXT_ELEMENT_FIELDS,
  convertValueTimezone,
  naiveDateTimeInTimezone,
  resolveCardImageValue,
  resolveCardTextElement,
  resolveCardTextElements,
} from './lib/card-render';

// mailing.mailing checks and mail.compose.message URLs (mailing_mailing.py, mail_compose_message.py)
export type { CardBodyEntry, CardMailingLang, MailingDomainInput } from './lib/mailing';
export {
  CARD_IMAGE_URL_SOURCE,
  CARD_PREVIEW_URL_SOURCE,
  campaignPreviewBodyArch,
  cardRequiresSyncCount,
  cardsBeforeSendError,
  checkMailingDomain,
  checkMailingLang,
  computeCardLang,
  filterRecipientIds,
  processGenericCardUrlBody,
  shouldDedupeMailEmails,
} from './lib/mailing';

// HTTP controller decisions (controllers/marketing_card.py)
export type { CardRedirectInput, CardRedirectPlan } from './lib/controllers';
export {
  SOCIAL_NETWORK_USER_AGENTS,
  buildLinkedinShareOffsiteUrl,
  isSocialCrawler,
  planCardRedirect,
  shareStatusOnCrawler,
  shareStatusOnPreview,
} from './lib/controllers';

// LinkedIn API and composer helpers (utils/linkedin_api.py, controllers/marketing_card_linkedin.py, static interaction)
export type {
  LinkedinAccessTokenInput,
  LinkedinAuthorizationInput,
  LinkedinAuthState,
  LinkedinCallbackInput,
  LinkedinCallbackPlan,
  LinkedinMediaObject,
  LinkedinUgcPostInput,
  LinkedinUgcPostPayload,
  LinkedinUploadRegistration,
} from './lib/linkedin';
export {
  LINKEDIN_API_ENDPOINT,
  LINKEDIN_COMPOSER_SELECTOR,
  LINKEDIN_IMAGE_MAX_BYTES,
  LINKEDIN_MISSING_TOKEN_MESSAGE,
  LINKEDIN_OAUTH_ENDPOINT,
  LINKEDIN_SHARE_CALLBACK_PATH,
  LINKEDIN_SHARE_SCOPES,
  LINKEDIN_TEXTAREA_MIN_HEIGHT,
  LINKEDIN_TEXTAREA_SELECTOR,
  LINKEDIN_UPLOAD_MECHANISM,
  LINKEDIN_UPLOAD_RECIPE,
  LINKEDIN_UPLOAD_RELATIONSHIP,
  buildLinkedinAccessTokenParams,
  buildLinkedinAuthorizationUrl,
  buildLinkedinUgcPostPayload,
  buildLinkedinUploadRegistrationPayload,
  isLinkedinImageTooLarge,
  linkedinHeaders,
  linkedinUploadValues,
  planLinkedinCallback,
} from './lib/linkedin';

// cross-model guards and tag defaults (ir_model.py, utm_source.py, card_campaign_tag.py)
export {
  CARD_TAG_COLOR_MAX,
  CARD_TAG_COLOR_MIN,
  CARD_TAG_NAME_UNIQUE_MESSAGE,
  MARKETING_CARD_UTM_SOURCE_XML_ID,
  campaignIdsOnRemovedModels,
  cardTagColorFromDraw,
  checkProtectedUtmSourceUnlink,
} from './lib/models';
