// Pure ports of event.registration.answer and event.question.answer.
// Source: odoo-old/addons/event/models/event_registration_answer.py and
// event_question_answer.py (pinned 67611077d3ee):
//   event_registration_answer.py: _value_check :23-27,
//     _compute_display_name :29-32
//   event_question_answer.py: _unlink_except_selected_answer :18-21
// The ORM writes and unlinks stay in the caller.

import type { QuestionType } from './types';

export interface RegistrationAnswerValues {
  readonly valueAnswerId: bigint | null;
  readonly valueTextBox: string | null;
}

/**
 * `_value_check` (event_registration_answer.py:23-27): the SQL CHECK
 * `value_answer_id IS NOT NULL OR COALESCE(value_text_box, '') <> ''`; an
 * empty or null text with no suggested answer is the error.
 */
export function checkRegistrationAnswerValue(values: RegistrationAnswerValues): string | null {
  if (values.valueAnswerId != null) {
    return null;
  }
  if ((values.valueTextBox ?? '') !== '') {
    return null;
  }
  return 'There must be a suggested value or a text value.';
}

export interface RegistrationAnswerDisplayValues {
  readonly questionType: QuestionType;
  readonly answerName: string | null;
  readonly valueTextBox: string | null;
}

/**
 * `_compute_display_name` (event_registration_answer.py:29-32): the suggested
 * answer's name for a selection question, else the text answer.
 */
export function computeRegistrationAnswerDisplayName(
  values: RegistrationAnswerDisplayValues,
): string | null {
  return values.questionType === 'simple_choice' ? values.answerName : values.valueTextBox;
}

/**
 * `_unlink_except_selected_answer` (event_question_answer.py:18-21): a
 * suggested answer selected by attendees cannot be deleted.
 */
export function checkSelectedQuestionAnswerUnlink(selectedCount: number): string | null {
  return selectedCount > 0
    ? 'You cannot delete an answer that has already been selected by attendees.'
    : null;
}
