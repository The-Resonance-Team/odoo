// Pure ports of survey.user_input scoring and attempt computes.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_scoring_values :67-87
//   _compute_scoring_success :89-92
//   _compute_attempts_info  :125-167
// The writes and the SQL query of the attempts count stay in the caller: the
// rows and their aggregate are inputs here.

import { pythonRound } from './round';

export interface ScoringQuestion {
  readonly questionType: string;
  readonly isScoredQuestion: boolean;
  readonly answerScore: number;
  /** survey.question.answer.answer_score of every suggested answer. */
  readonly suggestedAnswerScores: readonly number[];
}

export interface UserInputScoringValuesInput {
  /** survey.user_input.predefined_question_ids, in recordset order. */
  readonly predefinedQuestions: readonly ScoringQuestion[];
  /** survey.user_input.line.answer_score of every answer line. */
  readonly lineAnswerScores: readonly number[];
}

export interface ScoringValues {
  readonly scoringPercentage: number;
  readonly scoringTotal: number;
}

/**
 * _compute_scoring_values (:67-87): the maximum obtainable score from the
 * predefined questions (best positive answer for a single choice, all positive
 * ones for a multi choice, the question score otherwise), and the answered
 * score as a rounded percentage. Rounding is Python's half-even.
 */
export function computeScoringValues(input: UserInputScoringValuesInput): ScoringValues {
  let totalPossibleScore = 0;
  for (const question of input.predefinedQuestions) {
    if (question.questionType === 'simple_choice') {
      totalPossibleScore += Math.max(
        0,
        ...question.suggestedAnswerScores.filter((score) => score > 0),
      );
    } else if (question.questionType === 'multiple_choice') {
      totalPossibleScore += question.suggestedAnswerScores
        .filter((score) => score > 0)
        .reduce((sum, score) => sum + score, 0);
    } else if (question.isScoredQuestion) {
      totalPossibleScore += question.answerScore;
    }
  }

  if (totalPossibleScore === 0) {
    return { scoringPercentage: 0, scoringTotal: 0 };
  }
  const scoreTotal = input.lineAnswerScores.reduce((sum, score) => sum + score, 0);
  const scorePercentage = (scoreTotal / totalPossibleScore) * 100;
  return {
    scoringPercentage: scorePercentage > 0 ? pythonRound(scorePercentage, 2) : 0,
    scoringTotal: scoreTotal,
  };
}

export interface ScoringSuccessInput {
  readonly scoringPercentage: number;
  /** survey.survey.scoring_success_min. */
  readonly scoringSuccessMin: number;
}

/** _compute_scoring_success (:89-92): the required score is reached. */
export function computeScoringSuccess(input: ScoringSuccessInput): boolean {
  return input.scoringPercentage >= input.scoringSuccessMin;
}

export interface AttemptRow {
  readonly id: number;
  readonly surveyId: number;
  readonly state: string;
  /** Odoo Boolean, null when unset. */
  readonly testEntry: boolean | null;
  readonly partnerId: number | null;
  readonly email: string | null;
  readonly inviteToken: string | null;
  /** survey_id.is_attempts_limited of this row's survey. */
  readonly isAttemptsLimited: boolean;
}

export interface AttemptsInfoRow {
  readonly id: number;
  readonly attemptsCount: number;
  readonly attemptsNumber: number;
}

/**
 * _compute_attempts_info (:125-167): the count and 1-based number of a
 * completed, non-test attempt for a limited survey, over the SQL aggregate of
 * :151-164. Matching follows its SQL: same survey, done, test_entry not true,
 * the invite token when the target has one, and the partner OR the email
 * equality (a NULL operand never matches). Rows outside the target filter keep
 * 1 and 1.
 */
export function planAttemptsInfo(
  rows: readonly AttemptRow[],
  targetIds: readonly number[],
): AttemptsInfoRow[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return targetIds.map((id) => {
    const target = byId.get(id);
    if (!target || target.state !== 'done' || target.testEntry || !target.isAttemptsLimited) {
      return { id, attemptsCount: 1, attemptsNumber: 1 };
    }
    const matches = rows.filter((candidate) => {
      if (candidate.surveyId !== target.surveyId || candidate.state !== 'done') {
        return false;
      }
      if (candidate.testEntry === true) {
        return false;
      }
      const tokenMatches =
        target.inviteToken === null || candidate.inviteToken === target.inviteToken;
      const partnerMatches =
        target.partnerId !== null &&
        candidate.partnerId !== null &&
        candidate.partnerId === target.partnerId;
      const emailMatches =
        target.email !== null && candidate.email !== null && candidate.email === target.email;
      return tokenMatches && (partnerMatches || emailMatches);
    });
    return {
      id,
      attemptsCount: matches.length,
      attemptsNumber: matches.filter((candidate) => candidate.id < target.id).length + 1,
    };
  });
}
