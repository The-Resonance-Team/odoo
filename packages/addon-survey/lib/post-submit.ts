// Pure ports of the survey.user_input conditional and post-submit flow.
// Source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _get_conditional_values               :526-561
//   _get_selected_suggested_answers       :563-571
//   _clear_inactive_conditional_answers   :573-594
//   _get_inactive_conditional_questions   :596-604
//   _get_print_questions                  :606-617
//   _get_next_post_submit_page_or_question :619-647
//   _get_post_submit_questions            :649-669
//   _is_last_post_submit_page_or_question :671-697
// The searches, unlinks and writes stay in the caller; question and answer
// maps are given as data.

export interface ConditionalMaps {
  readonly triggeringAnswersByQuestion: ReadonlyMap<number, readonly number[]>;
  readonly triggeredQuestionsByAnswer: ReadonlyMap<number, readonly number[]>;
}

export interface ConditionalValuesInput {
  /** survey.questions_selection: the conditional maps are ignored when 'random'. */
  readonly questionsSelection: string;
  readonly surveyMaps: ConditionalMaps;
  /** user_input_line_ids.suggested_answer_id, in line order. */
  readonly lineSuggestedAnswerIds: readonly (number | null)[];
}

export interface ConditionalValues {
  readonly triggeringAnswersByQuestion: ReadonlyMap<number, readonly number[]>;
  readonly triggeredQuestionsByAnswer: ReadonlyMap<number, readonly number[]>;
  readonly selectedAnswers: readonly number[];
}

const EMPTY_MAPS: ConditionalMaps = {
  triggeringAnswersByQuestion: new Map(),
  triggeredQuestionsByAnswer: new Map(),
};

/** _get_selected_suggested_answers (:563-571): the selected answer ids, deduplicated. */
export function getSelectedSuggestedAnswers(
  lineSuggestedAnswerIds: readonly (number | null)[],
): number[] {
  return [...new Set(lineSuggestedAnswerIds.filter((id): id is number => id !== null))];
}

/** _get_conditional_values (:526-561): the maps (empty for a randomized survey) and selected answers. */
export function computeConditionalValues(input: ConditionalValuesInput): ConditionalValues {
  const maps = input.questionsSelection === 'random' ? EMPTY_MAPS : input.surveyMaps;
  return {
    triggeringAnswersByQuestion: maps.triggeringAnswersByQuestion,
    triggeredQuestionsByAnswer: maps.triggeredQuestionsByAnswer,
    selectedAnswers: getSelectedSuggestedAnswers(input.lineSuggestedAnswerIds),
  };
}

/**
 * _get_inactive_conditional_questions (:596-604): a question with triggering
 * answers is inactive when none of them is selected.
 */
export function getInactiveConditionalQuestions(
  triggeringAnswersByQuestion: ReadonlyMap<number, readonly number[]>,
  selectedAnswers: readonly number[],
): number[] {
  const selected = new Set(selectedAnswers);
  const inactive: number[] = [];
  for (const [questionId, triggeringAnswers] of triggeringAnswersByQuestion) {
    if (triggeringAnswers.length > 0 && !triggeringAnswers.some((answer) => selected.has(answer))) {
      inactive.push(questionId);
    }
  }
  return inactive;
}

/** _clear_inactive_conditional_answers (:573-594): the lines to unlink. */
export function selectInactiveAnswerLineIds(
  lines: readonly { readonly lineId: number; readonly questionId: number }[],
  inactiveQuestionIds: readonly number[],
): number[] {
  const inactive = new Set(inactiveQuestionIds);
  return lines.filter((line) => inactive.has(line.questionId)).map((line) => line.lineId);
}

export interface PrintQuestionsInput {
  readonly isSessionAnswer: boolean;
  /** Inactive questions of the most voted answers, for a session answer. */
  readonly sessionInactiveQuestionIds: readonly number[];
  readonly triggeringAnswersByQuestion: ReadonlyMap<number, readonly number[]>;
  readonly selectedAnswers: readonly number[];
  /** survey.question_ids, in survey order. */
  readonly surveyQuestionIds: readonly number[];
}

/**
 * _get_print_questions (:606-617): the survey questions minus the inactive
 * ones, from the most voted answers in a session and from this input otherwise.
 */
export function computePrintQuestionIds(input: PrintQuestionsInput): number[] {
  const inactiveQuestions = input.isSessionAnswer
    ? input.sessionInactiveQuestionIds
    : getInactiveConditionalQuestions(input.triggeringAnswersByQuestion, input.selectedAnswers);
  const inactive = new Set(inactiveQuestions);
  return input.surveyQuestionIds.filter((id) => !inactive.has(id));
}

export interface PostSubmitLine {
  readonly questionId: number;
  readonly skipped: boolean;
  readonly questionConstrMandatory: boolean;
}

export interface PostSubmitInput {
  readonly lines: readonly PostSubmitLine[];
  readonly triggeredQuestionsByAnswer: ReadonlyMap<number, readonly number[]>;
  readonly selectedAnswers: readonly number[];
  /** user_input_line_ids.question_id: questions that already have a line. */
  readonly answeredQuestionIds: readonly number[];
  readonly questionSequences: ReadonlyMap<number, number>;
}

/**
 * _get_post_submit_questions (:649-669): the mandatory skipped questions and
 * the triggered questions not answered yet, sorted by sequence.
 */
export function computePostSubmitQuestions(input: PostSubmitInput): number[] {
  const ids: number[] = [];
  const push = (id: number): void => {
    if (!ids.includes(id)) {
      ids.push(id);
    }
  };
  for (const line of input.lines) {
    if (line.skipped && line.questionConstrMandatory) {
      push(line.questionId);
    }
  }
  const answered = new Set(input.answeredQuestionIds);
  for (const answer of input.selectedAnswers) {
    for (const questionId of input.triggeredQuestionsByAnswer.get(answer) ?? []) {
      if (!answered.has(questionId)) {
        push(questionId);
      }
    }
  }
  return ids.sort(
    (left, right) =>
      (input.questionSequences.get(left) ?? 0) - (input.questionSequences.get(right) ?? 0),
  );
}

export interface PostSubmitQuestionRef {
  readonly questionId: number;
  readonly pageId: number | null;
  readonly sequence: number;
}

export interface NextPostSubmitInput {
  readonly questionsLayout: string;
  readonly lastDisplayedPageId: number | null;
  /** Sequence of last_displayed_page_id; null when unset, which reads as 0. */
  readonly lastDisplayedSequence: number | null;
  readonly postSubmitQuestions: readonly PostSubmitQuestionRef[];
  readonly pageSequences: ReadonlyMap<number, number>;
}

function pageOrQuestionIds(layout: string, questions: readonly PostSubmitQuestionRef[]): number[] {
  if (layout !== 'page_per_section') {
    return questions.map((question) => question.questionId);
  }
  const ids: number[] = [];
  for (const question of questions) {
    if (question.pageId !== null && !ids.includes(question.pageId)) {
      ids.push(question.pageId);
    }
  }
  return ids;
}

/**
 * _get_next_post_submit_page_or_question (:619-647): the next page or question
 * after the last displayed one by sequence, looping back to the first.
 */
export function computeNextPostSubmitPageOrQuestion(input: NextPostSubmitInput): number | null {
  const ids = pageOrQuestionIds(input.questionsLayout, input.postSubmitQuestions);
  if (ids.length === 0) {
    return null;
  }
  if (input.lastDisplayedPageId === ids[ids.length - 1]) {
    return ids[0] as number;
  }
  const lastSequence = input.lastDisplayedSequence ?? 0;
  const next = ids.find((id) => sequenceOf(id, input) > lastSequence);
  return next ?? (ids[0] as number);
}

function sequenceOf(id: number, input: NextPostSubmitInput): number {
  if (input.questionsLayout === 'page_per_section') {
    return input.pageSequences.get(id) ?? 0;
  }
  return input.postSubmitQuestions.find((question) => question.questionId === id)?.sequence ?? 0;
}

export interface LastPostSubmitInput {
  readonly questionsLayout: string;
  readonly postSubmitQuestions: readonly PostSubmitQuestionRef[];
  readonly pageOrQuestionId: number;
}

/**
 * _is_last_post_submit_page_or_question (:671-697): true for a one-page
 * survey, when nothing is left to answer, or when the given page or question
 * is the only one left.
 */
export function isLastPostSubmitPageOrQuestion(input: LastPostSubmitInput): boolean {
  if (input.questionsLayout === 'one_page') {
    return true;
  }
  const ids = pageOrQuestionIds(input.questionsLayout, input.postSubmitQuestions);
  if (ids.length === 0) {
    return true;
  }
  return ids.length === 1 && ids[0] === input.pageOrQuestionId;
}
