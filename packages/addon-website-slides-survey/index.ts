// Public entry point: pure ports of Odoo 20 website_slides_survey behavior
// (course certifications: slide certification values, challenge categories,
// certification URLs, failed-attempt membership flow, completion and certified
// counts, actions and the survey unlink guard). Implementation lives in lib/
// and is private (packages/README.md). ORM writes, mail rendering, controllers
// and the frontend JS are not ported; docs/diff/website-slides-survey.md maps
// every method to ported, gap or out of scope.

export type {
  CertificationSlideNameValues,
  MarkCompleteActions,
  SlideTypeValues,
} from './lib/certification';
export {
  computeCertificationSlideName,
  computeIsPreview,
  computeMarkCompleteActions,
  computeSlideIconClass,
  computeSlideType,
  selectSlidesToCertify,
} from './lib/certification';

export type {
  CertificationSurveyRef,
  ChallengeCategory,
  ChallengeCategoryPlan,
} from './lib/challenge';
export { planChallengeCategoryWrites, prepareSlideChallengeCategory } from './lib/challenge';

export type {
  CertificationAnswerRequest,
  CertificationAttempt,
  CertificationMembership,
  CertificationUrlPlan,
  CertificationUrlSlide,
} from './lib/certification-url';
export { planCertificationUrls } from './lib/certification-url';

export type {
  FailedAttemptInput,
  FailedAttemptMembership,
  FailedAttemptPlan,
  SlidePartnerDetachPlan,
  SlidePartnerMembership,
} from './lib/attempts';
export { planFailedAttempts, planSlidePartnerDetach } from './lib/attempts';

export type { ChannelPartnerRef, SlidePartnerSuccess } from './lib/completion';
export {
  computeMembersCertifiedCount,
  computeSurveyScoringSuccess,
  planCertifiedChannelPartners,
  selectSlidesToMarkCompleted,
} from './lib/completion';

export type { ActionChannel, UnlinkSurveyRef, WindowAction } from './lib/actions';
export {
  buildCertifiedMembersAction,
  buildSurveyChannelsAction,
  computeCertificationUnlinkError,
} from './lib/actions';

export type { SlideChannelLink, SlideStatisticRow } from './lib/channel';
export { computeSlideChannelData, countCertificationSlides } from './lib/channel';
