// Pure ports of survey.user_input time-limit computes.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_survey_time_limit_reached   :94-107
//   _compute_question_time_limit_reached :109-124
// The current time is an input: Odoo reads fields.Datetime.now() inside the
// compute.

import { addMinutes, addSeconds } from './dates';

export interface SurveyTimeLimitInput {
  readonly isSessionAnswer: boolean;
  readonly startDatetime: Date | null;
  /** survey_id.is_time_limited. */
  readonly isTimeLimited: boolean;
  /** survey_id.time_limit, in minutes. */
  readonly timeLimit: number;
  readonly now: Date;
}

/** _compute_survey_time_limit_reached (:94-107): the start plus the limit is past. */
export function computeSurveyTimeLimitReached(input: SurveyTimeLimitInput): boolean {
  if (input.isSessionAnswer || !input.startDatetime) {
    return false;
  }
  return (
    input.isTimeLimited &&
    input.now.getTime() >= addMinutes(input.startDatetime, input.timeLimit).getTime()
  );
}

export interface QuestionTimeLimitInput {
  readonly isSessionAnswer: boolean;
  /** survey_id.session_question_start_time. */
  readonly sessionQuestionStartTime: Date | null;
  /** survey_id.session_question_id.is_time_limited. */
  readonly sessionQuestionIsTimeLimited: boolean;
  /** survey_id.session_question_id.time_limit, in seconds. */
  readonly sessionQuestionTimeLimit: number;
  readonly now: Date;
}

/** _compute_question_time_limit_reached (:109-124): the session question limit. */
export function computeQuestionTimeLimitReached(input: QuestionTimeLimitInput): boolean {
  if (input.isSessionAnswer && input.sessionQuestionStartTime) {
    return (
      input.sessionQuestionIsTimeLimited &&
      input.now.getTime() >=
        addSeconds(input.sessionQuestionStartTime, input.sessionQuestionTimeLimit).getTime()
    );
  }
  return false;
}
