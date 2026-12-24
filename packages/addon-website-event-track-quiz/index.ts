// Public entry point: pure ports of Odoo 20 website_event_track_quiz.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website_event_track_quiz.md maps every method to ported, gap or
// out of scope; controllers, views, assets and ORM/DML are not ported.

export type { CommunityMenuValues } from './lib/event-event';
export { computeCommunityMenu } from './lib/event-event';

export type { AnswersIntegrityValues, QuizAnswerValues } from './lib/event-quiz';
export {
  EVENT_QUIZ_ANSWER_DEFAULTS,
  EVENT_QUIZ_ANSWER_FIELDS,
  EVENT_QUIZ_ANSWER_ORDER,
  EVENT_QUIZ_DEFAULTS,
  EVENT_QUIZ_FIELDS,
  EVENT_QUIZ_QUESTION_FIELDS,
  EVENT_QUIZ_QUESTION_ORDER,
  checkAnswersIntegrity,
  computeCorrectAnswerIds,
  computeQuestionAwardedPoints,
} from './lib/event-quiz';

export type {
  AddQuizActionValues,
  QuizDataTrack,
  QuizTrackValues,
  QuizVisitorDomainValues,
  TrackVisitorQuizRow,
  ViewQuizActionValues,
} from './lib/event-track';
export {
  EVENT_TRACK_QUIZ_FIELDS,
  addQuizAction,
  buildQuizVisitorDomain,
  computeQuizData,
  computeQuizId,
  computeQuizQuestionsCount,
  viewQuizAction,
} from './lib/event-track';

export {
  EVENT_TRACK_VISITOR_DEFAULTS,
  EVENT_TRACK_VISITOR_FIELDS,
} from './lib/event-track-visitor';

export type {
  QuizAnswerDetail,
  QuizAnswersDetails,
  QuizSubmitPlan,
  QuizSubmitResult,
  QuizSubmitResultAnswer,
} from './lib/quiz-controller';
export {
  QUIZ_RESET_VALUES,
  canResetQuiz,
  getQuizAnswersDetails,
  planQuizSubmit,
} from './lib/quiz-controller';

export type {
  LeaderboardEntry,
  LeaderboardRenderValues,
  LeaderboardValues,
  LeaderboardVisitor,
  TrackVisitorPoints,
} from './lib/community-controller';
export {
  LEADERBOARD_PAGER_MAX_PAGES,
  LEADERBOARD_VISITORS_PER_PAGE,
  computeLeaderboard,
  computeLeaderboardRenderValues,
} from './lib/community-controller';

export type { QuizSubmitData, QuizTrackData } from './lib/quiz-interaction';
export {
  applyQuizSubmitResult,
  parseQuizTrackData,
  quizAlertMessage,
} from './lib/quiz-interaction';
