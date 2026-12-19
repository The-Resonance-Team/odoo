// Public entry point: pure ports of Odoo 20 website_slides. Implementation
// lives in lib/ and is private (packages/README.md). ORM writes, mail,
// controllers, frontend JS and HTTP metadata fetches are not ported;
// docs/diff/website-slides.md maps every method to ported, gap or out of scope.

export type { Domain, DomainLeaf } from './lib/domain';

export type { MemberStatus, RequestAccessResult } from './lib/channel-access';
export {
  canAddMembers,
  channelVisibilityDomain,
  enrollForVisibility,
  isChannelVisible,
  memberSearchDomain,
  membershipFlags,
  requestAccessDecision,
} from './lib/channel-access';

export type { ChannelActionRights } from './lib/channel-permissions';
export {
  canPublishChannel,
  canPublishSlide,
  canUploadChannel,
  channelActionRights,
  channelAllowsComment,
  slideMarkCompleteActions,
} from './lib/channel-permissions';

export type { WebsiteSlidesConstraint, WebsiteSlidesConstraintError } from './lib/constraints';
export {
  checkChannelEnroll,
  checkChannelPartnerCompletion,
  checkSlideContentExclusion,
  checkSlidePartnerVote,
} from './lib/constraints';

export type { MembersCounts, SlideStatRow, SlidesStatistics } from './lib/channel-stats';
export {
  channelBackgroundImageUrl,
  channelSlidesStatistics,
  channelUserStatistics,
  membersCounts,
  partitionChannelSlides,
  partnerHasNewContent,
  prerequisiteUserHasCompleted,
} from './lib/channel-stats';

export type { ActionContext, InviteWizardAction, MembersAction } from './lib/channel-actions';

export type { ChannelInvitePlan } from './lib/channel-invite';
export {
  channelInviteUrl,
  planChannelInvite,
  shouldSendInviteEmail,
  splitEmails,
} from './lib/channel-invite';
export { channelInviteWizardAction, channelMembersAction } from './lib/channel-actions';

export type { CompletionKarmaEntry, CompletionRecompute } from './lib/channel-partner';
export {
  completionDate,
  completionKarmaPlan,
  invitationLink,
  isExpiredInvitation,
  nextSlideId,
  recomputeCompletion,
  subtractMonths,
} from './lib/channel-partner';

export type { CategorizedSlidesGroup } from './lib/category-order';
export {
  assignCategoryIds,
  categorizeSlides,
  moveCategorySlides,
  nextCategoryId,
} from './lib/category-order';

export type {
  PreparedSlideCreateValues,
  PreparedSlideWriteValues,
  TranslatedValue,
} from './lib/defaults';
export {
  CHANNEL_DEFAULTS,
  SLIDE_CHANNEL_TAG_DEFAULTS,
  SLIDE_CHANNEL_TAG_GROUP_DEFAULTS,
  SLIDE_DEFAULTS,
  copyChannelData,
  isHtmlEmpty,
  populateDescriptionShort,
  prepareSlideCreateValues,
  prepareSlideWriteValues,
} from './lib/defaults';

export type { EmbedCodeValues, EmbedCodes } from './lib/embed';
export { embedCodes, embedIncrementUrl, embedWebsiteName } from './lib/embed';

export {
  companyCourseCounts,
  partnerChannelValues,
  partnerCoursesActionDomain,
  partnerCoursesSearchDomain,
} from './lib/partner-courses';

export type { EarnedKarmaEntry, QuizInfo, QuizPartnerRow, QuestionStatistics } from './lib/quiz';
export {
  answersValidationError,
  nextQuizKarmaGain,
  planEarnedKarma,
  questionStatistics,
  quizDoneError,
  quizDoneKarma,
  quizDoneKarmaPlan,
  quizInfo,
  wonQuizKarma,
} from './lib/quiz';

export type { ResourceConstraint, ResourceConstraintError, ResourceType } from './lib/resources';
export {
  checkResourceValues,
  fileExtension,
  resetResourceValues,
  resourceDownloadUrl,
  resourceName,
} from './lib/resources';

export type { SearchDetail, SearchMappingEntry } from './lib/search';
export {
  channelSearchDetail,
  channelSearchRenderResult,
  formatDuration,
  slideSearchDetail,
  slideSearchIcon,
} from './lib/search';

export type { SlideType, VideoSourceType } from './lib/slide-content';
export {
  completionTimeForPdfPages,
  googleDriveDocumentId,
  isPdfContent,
  slideIconClass,
  slideType,
  videoSourceType,
  vimeoVideoId,
  youtubeVideoId,
} from './lib/slide-content';

export type { CategorySlidesStatistics, SlidePartnerRow } from './lib/slide-membership';
export {
  categoryCompleted,
  categoryCompletionTime,
  categorySlidesStatistics,
  embedViewsCount,
  isNewSlide,
  likeInfo,
  nextVote,
  planVotes,
  slideViewsCount,
  totalViews,
  userMembership,
} from './lib/slide-membership';

export {
  channelWebsiteUrl,
  slideShareUrl,
  slideWebsiteUrl,
  slugRecord,
  slugifyOne,
  unslug,
  websiteSlug,
} from './lib/slug';
