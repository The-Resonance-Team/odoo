// Pure ports of the survey-level scoring computes and checks.
// Source: odoo-old/addons/survey/models/survey_user_input.py and
// survey_survey.py (pinned 67611077d3ee). The ORM writes stay in the caller.

import { pythonRound } from './python-round';
import type { QuestionType, ScoringType } from './types';

/** One suggested answer, as far as the score computations read it. */
export interface SuggestedAnswerScore {
  readonly answerScore: number;
}

/** One question of survey.user_input.predefined_question_ids. */
export interface ScoringQuestion {
  readonly questionType: QuestionType;
  readonly isScoredQuestion: boolean;
  readonly answerScore: number;
  readonly suggestedAnswerScores: readonly number[];
}

export interface ScoringValuesInput {
  readonly predefinedQuestions: readonly ScoringQuestion[];
  readonly lineScores: readonly number[];
}

export interface ScoringValues {
  readonly scoringPercentage: number;
  readonly scoringTotal: number;
}

function positiveSum(values: readonly number[]): number {
  return values.filter((value) => value > 0).reduce((total, value) => total + value, 0);
}

/**
 * `_compute_scoring_values` (survey_user_input.py:67-87): the possible score
 * is the best positive answer of a simple choice, the sum of positive answers
 * of a multiple choice and the question score of every other scored question.
 * No possible score resets both values to zero; otherwise the percentage is
 * the earned score over the possible score, rounded to two decimals and
 * floored at zero when the earned score is not positive.
 */
export function computeScoringValues(input: ScoringValuesInput): ScoringValues {
  let totalPossibleScore = 0;
  for (const question of input.predefinedQuestions) {
    if (question.questionType === 'simple_choice') {
      totalPossibleScore += Math.max(
        0,
        ...question.suggestedAnswerScores.filter((score) => score > 0),
      );
    } else if (question.questionType === 'multiple_choice') {
      totalPossibleScore += positiveSum(question.suggestedAnswerScores);
    } else if (question.isScoredQuestion) {
      totalPossibleScore += question.answerScore;
    }
  }

  if (totalPossibleScore === 0) {
    return { scoringPercentage: 0, scoringTotal: 0 };
  }
  const scoringTotal = input.lineScores.reduce((total, score) => total + score, 0);
  const scorePercentage = (scoringTotal / totalPossibleScore) * 100;
  return {
    scoringPercentage: scorePercentage > 0 ? pythonRound(scorePercentage, 2) : 0,
    scoringTotal,
  };
}

export interface ScoringSuccessInput {
  readonly scoringPercentage: number;
  readonly scoringSuccessMin: number;
}

/** `_compute_scoring_success` (survey_user_input.py:89-92). */
export function computeScoringSuccess(input: ScoringSuccessInput): boolean {
  return input.scoringPercentage >= input.scoringSuccessMin;
}

export interface MaxObtainableQuestion {
  readonly answerScore: number;
  readonly suggestedAnswerScores: readonly number[];
}

/**
 * `_compute_scoring_max_obtainable` (survey_survey.py:219-230): a question
 * counts for its own score when set, else for the positive suggested answers.
 * Python's `or` treats only 0.0 as false here.
 */
export function computeScoringMaxObtainable(questions: readonly MaxObtainableQuestion[]): number {
  return questions.reduce(
    (total, question) =>
      total +
      (question.answerScore !== 0
        ? question.answerScore
        : positiveSum(question.suggestedAnswerScores)),
    0,
  );
}

export interface ScoringTypeInput {
  readonly certification: boolean;
  readonly scoringType: ScoringType | null;
}

/**
 * `_compute_scoring_type` (survey_survey.py:377-383): a certification is
 * scored without answers, an unset scoring type is no scoring.
 */
export function computeScoringType(input: ScoringTypeInput): ScoringType {
  if (input.certification && (input.scoringType === null || input.scoringType === 'no_scoring')) {
    return 'scoring_without_answers';
  }
  if (input.scoringType === null) {
    return 'no_scoring';
  }
  return input.scoringType;
}

export interface CertificationInput {
  readonly certification: boolean;
  readonly scoringType: ScoringType;
}

/** `_compute_certification` (survey_survey.py:363-367): no scoring clears it. */
export function computeCertification(input: CertificationInput): boolean {
  return input.certification && input.scoringType !== 'no_scoring';
}

export interface SessionShowLeaderboardInput {
  readonly scoringType: ScoringType;
  readonly saveAsNicknameFlags: readonly boolean[];
}

/**
 * `_compute_session_show_leaderboard` (survey_survey.py:352-356): the
 * leaderboard needs a scoring survey and a question that saves a nickname.
 */
export function computeSessionShowLeaderboard(input: SessionShowLeaderboardInput): boolean {
  return input.scoringType !== 'no_scoring' && input.saveAsNicknameFlags.some(Boolean);
}

export interface ScoringAfterPageSurvey {
  readonly scoringType: ScoringType;
  readonly usersCanGoBack: boolean;
  readonly title: string;
}

/**
 * `_check_scoring_after_page_availability` (survey_survey.py:448-455): the
 * error message listing every survey that combines roaming and after-page
 * scoring, or null. Odoo raises ValidationError; the caller decides.
 */
export function checkScoringAfterPageAvailability(
  surveys: readonly ScoringAfterPageSurvey[],
): string | null {
  const failing = surveys.filter(
    (survey) => survey.scoringType === 'scoring_with_answers_after_page' && survey.usersCanGoBack,
  );
  if (failing.length === 0) {
    return null;
  }
  return (
    'Combining roaming and "Scoring with answers after each page" is not possible; ' +
    'please update the following surveys:\n- ' +
    failing.map((survey) => survey.title).join('\n- ')
  );
}

export interface SurveyScoringValidityInput {
  readonly scoringType: ScoringType;
  readonly scoringMaxObtainable: number;
}

/**
 * The scoring part of `check_validity` (survey_survey.py:1042-1045): a scored
 * survey needs a positive obtainable score.
 */
export function checkSurveyScoringValidity(input: SurveyScoringValidityInput): string | null {
  if (input.scoringType !== 'no_scoring' && input.scoringMaxObtainable <= 0) {
    return 'A scored survey needs at least one question that gives points.\nPlease check answers and their scores.';
  }
  return null;
}

export interface GlobalSuccessInput {
  readonly successCount: number;
  readonly failedCount: number;
  readonly completedCount: number;
}

export interface GlobalSuccessStatistics {
  readonly globalSuccessRate: number;
  readonly countAll: number;
  readonly countFinished: number;
  readonly countFailed: number;
  readonly countPassed: number;
}

/**
 * The success block of survey.survey._prepare_statistics
 * (survey_survey.py:1205-1234): the read_group of scoring_success is passed
 * in as counts. The rate is one decimal, zero when nobody answered.
 */
export function computeGlobalSuccessStatistics(input: GlobalSuccessInput): GlobalSuccessStatistics {
  const total = input.successCount + input.failedCount;
  return {
    globalSuccessRate: total > 0 ? pythonRound((input.successCount / total) * 100, 1) : 0,
    countAll: total,
    countFinished: input.completedCount,
    countFailed: input.failedCount,
    countPassed: total - input.failedCount,
  };
}
