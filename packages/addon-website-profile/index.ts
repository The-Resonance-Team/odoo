// Public entry point: pure ports of the Odoo 20 `website_profile` addon
// (profile access, email validation tokens, URL-from info, user values, badge
// and rank pages, leaderboard paging and rank display decisions).
// Implementation lives in lib/ and is private (packages/README.md). The HTTP
// controllers, ORM writes, mail delivery, views and frontend assets are not
// ported; docs/diff/website-profile.md maps every method to ported, gap or out
// of scope.

export type { Domain, DomainLeaf } from './lib/domain';

export type {
  AvatarField,
  AvatarUser,
  ProfileAccessDecision,
  ProfileAccessInput,
  ProfileAccessReason,
} from './lib/access';
export {
  AVATAR_FIELDS,
  DEFAULT_KARMA_PROFILE_MIN,
  PROFILE_KARMA_MESSAGE,
  PROFILE_PRIVATE_MESSAGE,
  checkAvatarAccess,
  checkUserProfileAccess,
  isAllowedAvatarField,
  profileAccessDenialMessage,
} from './lib/access';

export type { UrlFromInfo, UrlFromInfoInput } from './lib/url-from';
export { prepareUrlFromInfo } from './lib/url-from';

export type {
  ProfileTokenInput,
  ProfileUuidResolution,
  ProfileValidationEmailPlan,
  ProfileValidationEmailPlanInput,
  ProfileValidationParamsInput,
  ProfileValidationTokenResult,
  UrlParam,
} from './lib/profile-token';
export {
  VALIDATION_KARMA_GAIN,
  buildProfileValidationUrl,
  formatMidnight,
  generateProfileToken,
  planProfileValidationEmail,
  processProfileValidationToken,
  profileTokenPayload,
  profileValidationParams,
  quotePlus,
  resolveProfileUuid,
  urlEncode,
} from './lib/profile-token';

export type {
  AllUsersValue,
  AllUsersValueInput,
  PrepareUserProfileValuesInput,
  PrepareUserValuesInput,
  SessionValidationFlags,
  UserProfileValues,
  UserValues,
} from './lib/user-values';
export {
  prepareAllUsersValues,
  prepareUserProfileValues,
  prepareUserValues,
  stripEditTranslations,
} from './lib/user-values';

export type {
  BadgeCategoryInput,
  BadgeImageKind,
  BadgePublication,
  GrantedUsersCount,
  KarmaRank,
} from './lib/badges';
export {
  badgeImageKind,
  badgeLevelImagePath,
  countPublishedBadges,
  prepareBadgesDomain,
  ranksBadgesUrl,
  shouldLoadRanks,
  sortBadgesByGrantedCount,
  sortRanksByKarmaMinDesc,
} from './lib/badges';

export type {
  CurrentUserInclusionInput,
  KarmaGainRange,
  KarmaPositionData,
  KarmaPositionResult,
  PositionedUser,
  RenderValuesInput,
} from './lib/leaderboard';
export {
  ALL_USERS_BASE_DOMAIN,
  ALL_USERS_ORDER,
  PAGER_MAX_PAGES,
  USERS_PER_PAGE,
  allUsersDomain,
  applyCurrentUserPosition,
  applyKarmaPositions,
  computePageCount,
  computePagerScope,
  groupByOrAll,
  karmaGainRange,
  positionMapFromResults,
  prepareRenderValues,
  shouldIncludeCurrentUser,
  top3Users,
} from './lib/leaderboard';

export {
  computeKarmaToNextRank,
  computeRankProgress,
  isProfileVerified,
  karmaGainBadgeClass,
  karmaGainLabel,
  karmaGainPeriodLabel,
  rankMedalImagePath,
} from './lib/rank-display';

export type {
  AddressValidationInput,
  CountryChangeInput,
  ProfileEditPermissionInput,
  ProfileEditValues,
} from './lib/profile-editor';
export {
  COUNTRY_CHANGE_DENIED_MESSAGE,
  EDIT_PROFILE_DENIED_MESSAGE,
  canEditProfile,
  checkCountryChangeAllowed,
  checkProfileEditAllowed,
  editProfileValues,
  resolveEditedUserId,
  shouldResetValidationEmailSent,
} from './lib/profile-editor';

export type {
  EmailValidationBanner,
  EmailValidationBannerInput,
  ValidationAlertClasses,
} from './lib/validation-banner';
export {
  emailValidationBanners,
  myAccountRedirect,
  shouldSendValidationEmail,
  validationAlertClasses,
} from './lib/validation-banner';
