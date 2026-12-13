// Pure ports of survey.user_input scoring and attempt computes.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_scoring_values :67-87   (the canonical port is in lib/scoring.ts)
//   _compute_attempts_info  :125-167
// The writes and the SQL query of the attempts count stay in the caller: the
// rows and their aggregate are inputs here.

import {
  type ScoringQuestion,
  type ScoringValues,
  computeScoringValues as computeSurveyScoringValues,
} from './scoring';

export interface UserInputScoringValuesInput {
  /** survey.user_input.predefined_question_ids, in recordset order. */
  readonly predefinedQuestions: readonly ScoringQuestion[];
  /** survey.user_input.line.answer_score of every answer line. */
  readonly lineAnswerScores: readonly number[];
}

/**
 * _compute_scoring_values (:67-87) with the line-shaped input of this slice:
 * delegates to the canonical port in lib/scoring.ts, which uses exact Python
 * half-even rounding.
 */
export function computeScoringValues(input: UserInputScoringValuesInput): ScoringValues {
  return computeSurveyScoringValues({
    predefinedQuestions: input.predefinedQuestions,
    lineScores: input.lineAnswerScores,
  });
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
