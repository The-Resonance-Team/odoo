// Pure ports of survey.question indexing and the survey speed-rating plan.
// Source: odoo-old/addons/survey/models/survey_question.py (pinned 67611077d3ee)
//   _index                          :590-600
//   _update_time_limit_from_survey  :602-630
// The loop of survey_survey.py:429-433 lives in planTimeLimitUpdates.

/**
 * `_index` (survey_question.py:590-600): the position in the survey's ordered
 * question_and_page list; -1 when the question is not in it (Odoo would
 * raise).
 */
export function questionIndex(id: number, questionAndPageIds: readonly number[]): number {
  return questionAndPageIds.indexOf(id);
}

export interface TimeLimitQuestionValues {
  readonly isTimeCustomized: boolean;
  readonly isTimeLimited: boolean;
  readonly timeLimit: number | null;
  readonly surveySpeedRating: boolean;
  readonly surveySpeedRatingTimeLimit: number | null;
}

export interface TimeLimitChange {
  readonly isTimeLimited?: boolean | null;
  readonly timeLimit?: number | null;
}

export interface TimeLimitValues {
  readonly isTimeLimited: boolean;
  readonly timeLimit: number | null;
  readonly isTimeCustomized: boolean;
}

/**
 * `_update_time_limit_from_survey` (survey_question.py:602-630): questions
 * that were not customized take the survey values; a customized question
 * whose values match the survey again stops being customized.
 */
export function updateTimeLimitFromSurvey(
  question: TimeLimitQuestionValues,
  change: TimeLimitChange,
): TimeLimitValues {
  let isTimeLimited = question.isTimeLimited;
  let timeLimit = question.timeLimit;
  if (!question.isTimeCustomized) {
    if (change.isTimeLimited !== undefined && change.isTimeLimited !== null) {
      isTimeLimited = change.isTimeLimited;
    }
    if (change.timeLimit !== undefined && change.timeLimit !== null) {
      timeLimit = change.timeLimit;
    }
  }
  const backToDefault =
    isTimeLimited === question.surveySpeedRating &&
    (!isTimeLimited || timeLimit === question.surveySpeedRatingTimeLimit);
  return {
    isTimeLimited,
    timeLimit,
    isTimeCustomized: question.isTimeCustomized && !backToDefault,
  };
}

/**
 * The loop of `_onchange_session_speed_rating` (survey_survey.py:429-433):
 * every question of the survey is updated from the new speed-rating values.
 */
export function planTimeLimitUpdates(
  questions: readonly TimeLimitQuestionValues[],
  change: TimeLimitChange,
): TimeLimitValues[] {
  return questions.map((question) => updateTimeLimitFromSurvey(question, change));
}
