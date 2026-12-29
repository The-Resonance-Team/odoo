// Public entry point: pure ports of Odoo 20 hr_recruitment_survey.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/hr_recruitment_survey.md maps every method to ported, gap or out
// of scope.
// Source: odoo-old/addons/hr_recruitment_survey (pinned 67611077d3ee).

// survey.survey survey_type extension (survey-type.ts).
export type { RecruitmentSurveyType } from './lib/survey-type';
export type { RecruitmentAllowedSurveyTypesValues } from './lib/survey-type';
export {
  computeRecruitmentAllowedSurveyTypes,
  RECRUITMENT_SURVEY_TYPE,
  RECRUITMENT_SURVEY_TYPE_ONDELETE,
  RECRUITMENT_SURVEY_TYPE_SELECTION,
} from './lib/survey-type';

// hr.job and survey.survey job-related methods (survey-job.ts).
export type {
  ActionDomain,
  CompanyJob,
  DomainLeaf,
  JobCompanyRow,
  JobCountRow,
  NewSurveyAction,
  OpenJobsAction,
  RecruitmentFormViewValues,
  RelatedJobsAction,
  SingleJobAction,
} from './lib/survey-job';
export {
  computeInterviewSurveyTitle,
  computeJobCounts,
  INTERVIEW_FORM_TITLE_PREFIX,
  planCompletedAnswersAction,
  planNewSurveyAction,
  planOpenJobsAction,
  RECRUITMENT_SURVEY_FORM_VIEW_XMLID,
  shouldUseRecruitmentFormView,
} from './lib/survey-job';

// hr.applicant survey behavior (applicant-survey.ts).
export type {
  ApplicantChangeEvent,
  ApplicantChangeValues,
  ExpiredAnswer,
  PrintSurveyResponse,
  SendSurveyAction,
  SendSurveyContext,
  SendSurveyContextInput,
  SurveyAnswer,
} from './lib/applicant-survey';
export {
  APPLICANT_SURVEY_DEADLINE_DAYS,
  buildSendSurveyContext,
  checkApplicantName,
  EXPIRABLE_ANSWER_STATES,
  planExpiredSurveyAnswers,
  planSendSurveyAction,
  selectPrintSurveyAnswer,
  shouldExpireApplicantAnswers,
} from './lib/applicant-survey';

// survey.user_input and controller hooks (user-input.ts).
export type { MarkDoneAnswer, MarkDoneNotification } from './lib/user-input';
export {
  buildApplicantDoneMessage,
  planMarkDoneNotifications,
  prepareRetryAdditionalValues,
} from './lib/user-input';

// hr.recruitment.survey.invite computes (invite-compute.ts).
export {
  computeHasManyApplicants,
  computeHideUrl,
  computeInviteSurveyAccessMode,
  computeSingleSurveyId,
  computeSurveyStartUrl,
  computeSurveyUsersCanSignup,
  computeSurveyUsersLoginRequired,
  RECRUITMENT_INVITE_DEFAULTS,
} from './lib/invite-compute';

// hr.recruitment.survey.invite recipients, access and searches (invite-access.ts).
export type {
  ApplicantAccessRow,
  EmailsOnchangePlan,
  InviteSearchDomain,
  InviteSurveyRef,
  PartnerUsers,
  RecruitmentEmailsOnchangeInput,
  SurveyJobInterviewers,
} from './lib/invite-access';
export {
  buildInviteSearchDomain,
  computeAccessibleByCurrentUser,
  computeAccessibleByInterviewerUser,
  computeAccessibleSurveyIdsByCurrentUser,
  computeAccessibleSurveyIdsByInterviewer,
  computeAllSurveysAreRecruitment,
  computeInviteIdsWithSurveyOutside,
  computeRecruitmentSurveyIds,
  planPartnersAccessCheck,
  planRecruitmentEmailsOnchange,
} from './lib/invite-access';

// hr.recruitment.survey.invite answers, subject and mail (invite-mail.ts).
export type {
  ApplicantAnswerCreate,
  ApplicantAnswerSource,
  ApplicantMailPlan,
} from './lib/invite-mail';
export {
  buildApplicantInviteMessage,
  computeRecruitmentInviteSubject,
  planApplicantMailSend,
  planPrepareApplicantAnswers,
} from './lib/invite-mail';
