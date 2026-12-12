// Public entry point: pure ports of Odoo 20 survey core behavior.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/survey-core.md, survey-scoring.md and survey.md map every method
// to ported, gap or out of scope. ./statistics, ./flow, ./invite, ./email and
// ./mail are the survey.user_input entry points of the input slice.
// Odoo 20 has no survey_stage.py or survey_question_answer.py: survey.question
// and survey.question.answer both live in survey_question.py.

export type {
  AccessMode,
  AnswerState,
  Id,
  ProgressionMode,
  QuestionType,
  QuestionsLayout,
  QuestionsSelection,
  ScoringType,
  SessionState,
  SurveyType,
} from './lib/types';

// survey.survey computes and defaults (survey.ts).
export { defaultAccessToken, defaultSurveyGet, SURVEY_DEFAULTS } from './lib/survey';
export type { SurveyDefaultGetInput } from './lib/survey';
export { computeSurveyBackgroundImageUrl } from './lib/survey';
export { computeScoringMaxObtainable } from './lib/survey';
export type { ScoringQuestionValues } from './lib/survey';
export { computeUsersCanSignup } from './lib/survey';
export { computeSurveyStatistic } from './lib/survey';
export type { SurveyStatisticRow, SurveyStatistics } from './lib/survey';
export { computeAnswerDurationAvg } from './lib/survey';
export { computePageAndQuestionIds } from './lib/survey';
export type { PageAndQuestionIds } from './lib/survey';
export { computeIsAttemptsLimited } from './lib/survey';
export type { IsAttemptsLimitedValues } from './lib/survey';
export { computeSessionShowLeaderboard } from './lib/survey';
export { computeHasConditionalQuestions } from './lib/survey';

// survey.survey certification, scoring and session configuration (survey-config.ts).
export { computeCertification, computeCertificationGiveBadge } from './lib/survey-config';
export { computeScoringType } from './lib/survey-config';
export { computeSessionAvailable } from './lib/survey-config';
export { computeAllowedSurveyTypes } from './lib/survey-config';
export { onchangeRestrictUserIds, onchangeSurveyType } from './lib/survey-config';
export type { RestrictUserIdsValues, SurveyTypeOnchangeValues } from './lib/survey-config';

// survey.survey checks, attempts, URLs and result statistics (survey-checks.ts).
export { checkScoringAfterPageAvailability } from './lib/survey-checks';
export { getNumberOfAttemptsLeft, hasAttemptsLeft } from './lib/survey-checks';
export { checkValidity } from './lib/survey-checks';
export type { SurveyValidityValues } from './lib/survey-checks';
export { getPrintUrl, getStartShortUrl, getStartUrl } from './lib/survey-checks';
export { prepareSurveyStatistics } from './lib/survey-checks';
export type { SurveyStatisticsGroup, SurveyStatisticsSummary } from './lib/survey-checks';
export { prepareChallengeCategory } from './lib/survey-checks';
export { getSupportedLangCodes } from './lib/survey-checks';

// survey.survey session helpers (survey-session.ts).
export { computeSessionCode, generateSessionCodes } from './lib/survey-session';
export type { ComputeSessionCodeValues, GenerateSessionCodesValues } from './lib/survey-session';
export { computeSessionLink, joinUrl } from './lib/survey-session';
export type { ComputeSessionLinkValues } from './lib/survey-session';
export { prepareMostVotedAnswers } from './lib/survey-session';
export type { MostVotedAnswer, SessionAnswerLine } from './lib/survey-session';

// survey.survey navigation and conditional questions (survey-navigation.ts).
export type { QuestionNode } from './lib/survey-navigation';
export { canGoBack } from './lib/survey-navigation';
export type { CanGoBackValues } from './lib/survey-navigation';
export { getPagesOrQuestions } from './lib/survey-navigation';
export type { PagesOrQuestionsValues } from './lib/survey-navigation';
export { getPagesAndQuestionsToShow } from './lib/survey-navigation';
export { getNextPageOrQuestion } from './lib/survey-navigation';
export type { NextPageOrQuestionValues } from './lib/survey-navigation';
export { isFirstPageOrQuestion, isLastPageOrQuestion } from './lib/survey-navigation';
export type { FirstPageOrQuestionValues, LastPageOrQuestionValues } from './lib/survey-navigation';
export { getConditionalMaps } from './lib/survey-navigation';
export type { ConditionalMaps } from './lib/survey-navigation';

// survey.survey randomized question selection (survey-predefined.ts).
export { prepareUserInputPredefinedQuestions } from './lib/survey-predefined';
export type { PredefinedQuestionsValues } from './lib/survey-predefined';

// survey.question computes, defaults and checks (question.ts).
export { defaultQuestionGet, QUESTION_DEFAULTS } from './lib/question';
export type { QuestionDefaultGetInput, QuestionDefaultValues } from './lib/question';
export { checkQuestionTypeForPages } from './lib/question';
export type { PageQuestionValues } from './lib/question';
export { computeQuestionPlaceholder } from './lib/question';
export { computeScaleMaxLabelPlaceholder, computeScaleMinLabelPlaceholder } from './lib/question';
export { computeBackgroundImage } from './lib/question';
export { computeBackgroundImageUrl } from './lib/question';
export type { QuestionBackgroundUrlValues } from './lib/question';
export { computeQuestionType } from './lib/question';
export { computePageId, computeQuestionIds } from './lib/question';
export type { QuestionOrderEntry } from './lib/question';
export {
  computeSaveAsEmail,
  computeSaveAsNickname,
  computeValidationRequired,
} from './lib/question';

// survey.question triggering and scoring (question-triggering.ts).
export { computeAllowedTriggeringQuestionIds } from './lib/question-triggering';
export type {
  AllowedTriggeringResult,
  AllowedTriggeringValues,
  TriggeringQuestionCandidate,
} from './lib/question-triggering';
export { computeTriggeringQuestionIds } from './lib/question-triggering';
export { computeIsScoredQuestion } from './lib/question-triggering';
export type { IsScoredQuestionValues } from './lib/question-triggering';
export { onchangeValidationParameters } from './lib/question-triggering';
export type { ValidationParameterValues } from './lib/question-triggering';

// survey.question indexing and speed rating (question-time-limit.ts).
export { questionIndex } from './lib/question-time-limit';
export { planTimeLimitUpdates, updateTimeLimitFromSurvey } from './lib/question-time-limit';
export type {
  TimeLimitChange,
  TimeLimitQuestionValues,
  TimeLimitValues,
} from './lib/question-time-limit';

// survey.question validation (question-validation.ts).
export {
  areValidAnswers,
  validateCharBox,
  validateChoice,
  validateDate,
  validateMatrix,
  validateNumericalBox,
  validateQuestion,
  validateScale,
} from './lib/question-validation';
export type { QuestionAnswerInput, QuestionValidationValues } from './lib/question-validation';
export { emailNormalize } from './lib/question-answer-values';

// survey.question.answer display and domain helpers (question-answer.ts).
export {
  ANSWER_DEFAULTS,
  MAX_ANSWER_NAME_LENGTH,
  computeAnswerDisplayName,
} from './lib/question-answer';
export type { AnswerDisplayNameValues } from './lib/question-answer';
export { computeValueLabel } from './lib/question-answer';
export type { AnswerValueLabelValues } from './lib/question-answer';
export { checkQuestionNotEmpty } from './lib/question-answer';
export type { AnswerQuestionValues } from './lib/question-answer';
export { getAnswerMatchingDomain } from './lib/question-answer';
export type { AnswerDomain, AnswerMatchingDomainValues } from './lib/question-answer';

// survey.question statistics data (question-stats.ts).
export type {
  MatrixRow,
  StatsData,
  StatsDataValues,
  StatisticsLine,
  SuggestedAnswer,
} from './lib/question-stats';
export {
  getStatsData,
  getStatsDataAnswers,
  getStatsDataScale,
  getStatsGraphDataMatrix,
} from './lib/question-stats';

// survey.question statistics summaries and correct answers (question-stats-summary.ts).
export type {
  ChoiceSummary,
  NumericalSummary,
  ScoredSummary,
  StatsSummary,
} from './lib/question-stats-summary';
export {
  getStatsSummaryData,
  getStatsSummaryDataChoice,
  getStatsSummaryDataNumerical,
  getStatsSummaryDataScored,
} from './lib/question-stats-summary';
export { getCorrectAnswers } from './lib/question-stats-summary';
export type {
  CorrectAnswer,
  CorrectAnswerQuestion,
  SuggestedAnswerRow,
} from './lib/question-stats-summary';

// survey.user_input answer, scoring and statistics helpers (survey answers
// and scoring slice, docs/diff/survey-scoring.md). Names the survey core above
// already exports keep their core meaning; the answer-side duplicates are
// aliased to a domain name here.

export type {
  AnswerLineValues,
  AnswerMatchingInput,
  AnswerScoreContext,
  AnswerScoreValues,
  AnswerTypeCheckValues,
  AnswerValueFields,
  SessionAnswerContext,
} from './lib/answer';
export type { AnswerQuestionValues as AnswerLineQuestionValues } from './lib/answer';
export { checkAnswerTypeSkipped, computeAnswerScore, getAnswerValue } from './lib/answer';
export { getAnswerMatchingDomain as getAnswerLineMatchingDomain } from './lib/answer';

export type {
  Domain,
  DomainLeaf,
  ScoredQuestionInput,
  SuggestedAnswerDomainInput,
} from './lib/question-scoring';
export { getSuggestedAnswerMatchingDomain } from './lib/question-scoring';

export type {
  CertificationInput,
  GlobalSuccessInput,
  GlobalSuccessStatistics,
  MaxObtainableQuestion,
  ScoringAfterPageSurvey,
  ScoringQuestion,
  ScoringSuccessInput,
  ScoringTypeInput,
  ScoringValues,
  ScoringValuesInput,
  SessionShowLeaderboardInput,
  SuggestedAnswerScore,
  SurveyScoringValidityInput,
} from './lib/scoring';
export {
  checkSurveyScoringValidity,
  computeGlobalSuccessStatistics,
  computeScoringSuccess,
  computeScoringValues,
} from './lib/scoring';
export { checkScoringAfterPageAvailability as checkSurveysScoringAfterPageAvailability } from './lib/scoring';
export { computeSessionShowLeaderboard as computeSessionShowLeaderboardFromFlags } from './lib/scoring';

export type {
  MultipleChoiceAnswerResultInput,
  SectionCounts,
  SimpleChoiceAnswerResultInput,
  StatisticsAnswerLine,
  StatisticsQuestion,
  StatisticsSuggestedAnswer,
  StatisticsTotal,
  UserInputStatistics,
  UserInputStatisticsInput,
} from './lib/user-input-statistics';
export {
  classifyMultipleChoiceAnswer,
  classifySimpleAnswer,
  classifySimpleChoiceAnswer,
  prepareUserInputStatistics,
} from './lib/user-input-statistics';

export type { AnswerResult, AnswerType } from './lib/types';

// survey.user_input, invite and mail entry points (survey input slice,
// docs/diff/survey.md). The ./statistics, ./flow, ./invite, ./email and ./mail
// entry points re-export the rest. Names the survey core, the answers slice or
// this index already exports keep their established meaning; the input-side
// duplicates of the same Odoo method are aliased to a domain name here.

export type { AttemptRow, AttemptsInfoRow } from './lib/user-input-scoring';
export { planAttemptsInfo } from './lib/user-input-scoring';
export type { UserInputScoringValuesInput } from './lib/user-input-scoring';
export { computeScoringValues as computeUserInputScoringValues } from './lib/user-input-scoring';

export type { QuestionTimeLimitInput, SurveyTimeLimitInput } from './lib/user-input-time';
export {
  computeQuestionTimeLimitReached,
  computeSurveyTimeLimitReached,
} from './lib/user-input-time';

export type {
  AnswerMatchingDomainInput,
  AnswerScoreInput,
  AnswerTypeSkippedInput,
  AnswerValueInput,
  SpeedRatingInput,
  SuggestedAnswerRef,
} from './lib/user-input-answer';
export { computeAnswerMatchingDomain, computeAnswerValue } from './lib/user-input-answer';
export { checkAnswerTypeSkipped as checkUserInputAnswerTypeSkipped } from './lib/user-input-answer';
export { computeAnswerScore as computeUserInputAnswerScore } from './lib/user-input-answer';

export type { LineDisplayNameInput } from './lib/user-input-display';
export { computeLineDisplayName } from './lib/user-input-display';
