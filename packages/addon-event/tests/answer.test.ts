import { describe, expect, test } from 'bun:test';
import {
  checkRegistrationAnswerValue,
  checkSelectedQuestionAnswerUnlink,
  computeRegistrationAnswerDisplayName,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_registration_answer.py
// and event_question_answer.py (pinned 67611077d3ee). Odoo case:
// odoo-old/addons/event/tests/test_event_internals.py
// (test_event_configuration_questions_from_type creates a text answer).

describe('checkRegistrationAnswerValue', () => {
  test('a suggested answer or a non-empty text is required', () => {
    // The SQL CHECK is value_answer_id IS NOT NULL OR
    // COALESCE(value_text_box, '') <> ''.
    expect(checkRegistrationAnswerValue({ valueAnswerId: 1n, valueTextBox: null })).toBeNull();
    expect(checkRegistrationAnswerValue({ valueAnswerId: null, valueTextBox: 'Value' })).toBeNull();
  });

  test('no answer and an empty or null text is the error', () => {
    expect(checkRegistrationAnswerValue({ valueAnswerId: null, valueTextBox: null })).toBe(
      'There must be a suggested value or a text value.',
    );
    expect(checkRegistrationAnswerValue({ valueAnswerId: null, valueTextBox: '' })).toBe(
      'There must be a suggested value or a text value.',
    );
  });
});

describe('computeRegistrationAnswerDisplayName', () => {
  test('a selection answer shows its suggested answer name', () => {
    expect(
      computeRegistrationAnswerDisplayName({
        questionType: 'simple_choice',
        answerName: 'Vegetarian',
        valueTextBox: 'ignored',
      }),
    ).toBe('Vegetarian');
  });

  test('any other question type shows the text answer', () => {
    expect(
      computeRegistrationAnswerDisplayName({
        questionType: 'text_box',
        answerName: null,
        valueTextBox: 'Value Registration Answer',
      }),
    ).toBe('Value Registration Answer');
    expect(
      computeRegistrationAnswerDisplayName({
        questionType: 'name',
        answerName: null,
        valueTextBox: null,
      }),
    ).toBeNull();
  });
});

describe('checkSelectedQuestionAnswerUnlink', () => {
  test('a selected answer cannot be deleted', () => {
    expect(checkSelectedQuestionAnswerUnlink(2)).toBe(
      'You cannot delete an answer that has already been selected by attendees.',
    );
    expect(checkSelectedQuestionAnswerUnlink(0)).toBeNull();
  });
});
