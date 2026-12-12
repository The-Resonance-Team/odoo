// Pure ports of event.question computes, checks and window actions.
// Source: odoo-old/addons/event/models/event_question.py (pinned
// 67611077d3ee):
//   _check_default_question_is_reusable :36-39
//   _compute_event_count               :41-50
//   _compute_is_reusable               :51-54
//   write (question type check)        :55-66
//   _unlink_except_answered_question   :67-71
//   _unlink_except_default_question    :72-76
//   action_view_question_answers       :77-97
//   action_event_view                  :98-102
// Searches, writes, unlinks and the xml action lookup stay in the caller.

import type { QuestionType } from './types';

export interface DefaultQuestionReusableValues {
  readonly isDefault: boolean | null;
  readonly isReusable: boolean | null;
}

/**
 * `_check_default_question_is_reusable` (:36-39): the SQL CHECK
 * `is_default IS DISTINCT FROM TRUE OR is_reusable IS TRUE`. Only a definite
 * FALSE violates it: default true with a null reusable is an error.
 */
export function checkDefaultQuestionReusable(values: DefaultQuestionReusableValues): string | null {
  if (values.isDefault !== true) {
    return null;
  }
  if (values.isReusable === true) {
    return null;
  }
  return 'A default question must be reusable.';
}

/**
 * `_compute_event_count` (:41-50): events per question, zero when none. Each
 * event counts once per question even if its m2m list repeats it.
 */
export function computeQuestionEventCounts(
  questionIds: readonly bigint[],
  eventQuestionIds: readonly (readonly bigint[])[],
): Map<bigint, number> {
  const counts = new Map<bigint, number>(questionIds.map((id) => [id, 0]));
  for (const ids of eventQuestionIds) {
    for (const id of new Set(ids)) {
      const count = counts.get(id);
      if (count !== undefined) {
        counts.set(id, count + 1);
      }
    }
  }
  return counts;
}

export interface QuestionReusableValues {
  readonly id: bigint;
  readonly isDefault: boolean;
  readonly isReusable: boolean;
}

/** `_compute_is_reusable` (:51-54): a default question is always reusable. */
export function computeQuestionIsReusable(
  questions: readonly QuestionReusableValues[],
): Map<bigint, boolean> {
  return new Map(
    questions.map((question) => [question.id, question.isDefault || question.isReusable]),
  );
}

/**
 * `write` (:55-66): changing a question's type is refused when the questions
 * whose type changes already have answers. `newType` null means the write does
 * not touch question_type; `answerCount` is the caller's search_count over the
 * changing questions.
 */
export function checkQuestionTypeChange(
  questions: readonly { readonly questionType: QuestionType }[],
  newType: QuestionType | null,
  answerCount: number,
): string | null {
  if (newType == null) {
    return null;
  }
  const changing = questions.filter((question) => question.questionType !== newType);
  if (changing.length > 0 && answerCount > 0) {
    return 'You cannot change the question type of a question that already has answers!';
  }
  return null;
}

/** `_unlink_except_answered_question` (:67-71). */
export function checkAnsweredQuestionUnlink(answerCount: number): string | null {
  return answerCount > 0
    ? 'You cannot delete a question that has already been answered by attendees. You can archive it instead.'
    : null;
}

/** `_unlink_except_default_question` (:72-76). */
export function checkDefaultQuestionUnlink(
  questionIds: readonly bigint[],
  defaultQuestionIds: readonly bigint[],
): string | null {
  const defaults = new Set(defaultQuestionIds);
  return questionIds.some((id) => defaults.has(id))
    ? 'You cannot delete a default question.'
    : null;
}

export interface QuestionActionContext {
  readonly id: bigint;
  readonly questionType: QuestionType;
  /** `env.context['search_default_event_id']`; falsy ids are ignored. */
  readonly searchDefaultEventId?: bigint | null;
  /** The action resolved from its xml id; returned with the overrides. */
  readonly baseAction: Readonly<Record<string, unknown>>;
}

/**
 * `action_view_question_answers` (:77-97): the registration report action
 * scoped to this question, plus the event filter from context and the views
 * that depend on the question type.
 */
export function computeQuestionAnswersAction(
  context: QuestionActionContext,
): Record<string, unknown> {
  const action: Record<string, unknown> = { ...context.baseAction };
  const actionContext: Record<string, unknown> = { search_default_question_id: context.id };
  if (context.searchDefaultEventId) {
    actionContext.search_default_event_id = context.searchDefaultEventId;
  }
  action.context = actionContext;
  action.domain = [['event_id.question_ids', 'in', [context.id]]];
  if (context.questionType === 'simple_choice') {
    action.views = [
      [false, 'graph'],
      [false, 'pivot'],
      [false, 'list'],
    ];
  } else if (context.questionType === 'text_box') {
    action.views = [[false, 'list']];
  }
  return action;
}

/** `action_event_view` (:98-102): the event action scoped to this question. */
export function computeQuestionEventAction(
  id: bigint,
  baseAction: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  return { ...baseAction, domain: [['question_ids', 'in', [id]]] };
}
