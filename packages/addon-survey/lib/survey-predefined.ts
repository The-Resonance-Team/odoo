// Pure port of survey.survey randomized question selection.
// Source: odoo-old/addons/survey/models/survey_survey.py (pinned 67611077d3ee)
//   _prepare_user_input_predefined_questions :628-652
// Odoo test: odoo-old/addons/survey/tests/test_survey_randomize.py.

import type { QuestionsSelection } from './types';

export interface PredefinedQuestionsValues {
  readonly questionsSelection: QuestionsSelection;
  /** survey.question_ids: every non-page question, in order. */
  readonly questionIds: readonly number[];
  /** page_id of each question in questionIds (null when it has no page). */
  readonly questionPageIds: ReadonlyMap<number, number | null>;
  /** survey.page_ids, in order. */
  readonly pageIds: readonly number[];
  /** page.question_ids per page. */
  readonly pageQuestionIds: ReadonlyMap<number, readonly number[]>;
  /** page.random_questions_count. */
  readonly randomQuestionsCount: ReadonlyMap<number, number>;
  /** random.sample: the caller owns randomness. */
  readonly sample: (items: readonly number[], count: number) => number[];
}

/**
 * `_prepare_user_input_predefined_questions` (survey_survey.py:628-652):
 * questions outside pages first, then each page either whole or sampled down
 * to its random question count when the selection is random. The result is a
 * recordset union: first occurrence wins.
 */
export function prepareUserInputPredefinedQuestions(values: PredefinedQuestionsValues): number[] {
  const result: number[] = [];
  const add = (id: number): void => {
    if (!result.includes(id)) {
      result.push(id);
    }
  };
  for (const questionId of values.questionIds) {
    if (values.questionPageIds.get(questionId) == null) {
      add(questionId);
    }
  }
  for (const pageId of values.pageIds) {
    const questionIds = values.pageQuestionIds.get(pageId) ?? [];
    if (values.questionsSelection === 'all') {
      questionIds.forEach(add);
      continue;
    }
    const count = values.randomQuestionsCount.get(pageId) ?? 1;
    if (count > 0 && count < questionIds.length) {
      values.sample(questionIds, count).forEach(add);
    } else {
      questionIds.forEach(add);
    }
  }
  return result;
}
