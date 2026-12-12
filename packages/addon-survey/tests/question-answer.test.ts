import { describe, expect, test } from 'bun:test';

import {
  MAX_ANSWER_NAME_LENGTH,
  checkQuestionNotEmpty,
  computeAnswerDisplayName,
  computeValueLabel,
  getAnswerMatchingDomain,
  ANSWER_DEFAULTS,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_question.py (pinned
// 67611077d3ee)
//   MAX_ANSWER_NAME_LENGTH    :871
//   _compute_display_name     :895-916
//   _compute_value_label      :919-927
//   _check_question_not_empty :930-934
//   _get_answer_matching_domain:936-942
// Odoo tests: odoo-old/addons/survey/tests/test_survey.py

describe('computeAnswerDisplayName (_compute_display_name, :895-916)', () => {
  test('short titles and labels are shown whole', () => {
    // test_survey.py:589-643 (test_suggested_answer_display_name), case 1.
    expect(
      computeAnswerDisplayName({
        valueLabel: 'Answer A is short',
        questionId: 1,
        questionType: 'simple_choice',
        questionTitle: 'Question 1',
      }),
    ).toBe('Question 1 : Answer A is short');
  });

  test('a long answer is elided', () => {
    // test_survey.py:589-643, case 2.
    expect(
      computeAnswerDisplayName({
        valueLabel:
          'Answer B is a very long answer, so it should itself be shortened or we would go too far',
        questionId: 2,
        questionType: 'simple_choice',
        questionTitle: 'Question 2',
      }),
    ).toBe(
      'Question 2 : Answer B is a very long answer, so it should itself be shortened or we...',
    );
  });

  test('a long question keeps at least 30 characters', () => {
    // test_survey.py:589-643, case 3.
    expect(
      computeAnswerDisplayName({
        valueLabel: 'Answer A is short',
        questionId: 3,
        questionType: 'simple_choice',
        questionTitle: 'Question 3 is a very long question, so what can we do?',
      }),
    ).toBe('Question 3 is a very long question, so what can we do? : Answer A is short');
    // case 4.
    expect(
      computeAnswerDisplayName({
        valueLabel: 'Answer B is a bit too long for Q4 now',
        questionId: 4,
        questionType: 'simple_choice',
        questionTitle: 'Question 4 is a very long question, so what can we do?',
      }),
    ).toBe(
      'Question 4 is a very long question, so what can... : Answer B is a bit too long for Q4 now',
    );
  });

  test('both parts can be elided', () => {
    // test_survey.py:589-643, case 5.
    expect(
      computeAnswerDisplayName({
        valueLabel: 'Answer C is so long that both the question and the answer will be shortened',
        questionId: 5,
        questionType: 'simple_choice',
        questionTitle: 'Question 5 is a very long question, so what can we do?',
      }),
    ).toBe('Question 5 is a very long... : Answer C is so long that both the question and the...');
  });

  test('matrix answers and answers without a question show only the label', () => {
    // test_survey.py:589-643, cases 6 and 7; :540-566
    // (test_matrix_rows_display_name) for the row label.
    const longLabel =
      "Answer B is a very long answer, but it is shown by itself so there shouldn't be any change";
    expect(
      computeAnswerDisplayName({
        valueLabel: longLabel,
        questionId: 7,
        questionType: 'matrix',
        questionTitle: 'Question 7',
      }),
    ).toBe(longLabel);
    expect(
      computeAnswerDisplayName({
        valueLabel: 'Answer A is short',
        questionId: null,
        questionType: null,
        questionTitle: null,
      }),
    ).toBe('Answer A is short');
  });

  test('the maximum answer name length is the client dropdown limit', () => {
    // survey_question.py:871
    expect(MAX_ANSWER_NAME_LENGTH).toBe(90);
  });
});

describe('computeValueLabel (_compute_value_label, :919-927)', () => {
  test('the value wins when set', () => {
    expect(
      computeValueLabel({
        value: 'Choice A',
        questionId: 1,
        answerId: 11,
        suggestedAnswerIds: [11, 12],
      }),
    ).toBe('Choice A');
  });

  test('an image-only answer is lettered by its index', () => {
    expect(
      computeValueLabel({
        value: null,
        questionId: 1,
        answerId: 12,
        suggestedAnswerIds: [11, 12, 13],
      }),
    ).toBe('B');
  });

  test('no question or no id falls back to the empty value', () => {
    expect(
      computeValueLabel({ value: null, questionId: null, answerId: 12, suggestedAnswerIds: [12] }),
    ).toBe('');
    expect(
      computeValueLabel({ value: null, questionId: 1, answerId: null, suggestedAnswerIds: [12] }),
    ).toBe('');
  });

  test('an id past Z has no letter', () => {
    const ids = Array.from({ length: 28 }, (_, index) => index + 1);
    expect(
      computeValueLabel({ value: null, questionId: 1, answerId: 28, suggestedAnswerIds: ids }),
    ).toBe('');
  });
});

describe('checkQuestionNotEmpty (_check_question_not_empty, :930-934)', () => {
  test('exactly one question reference is required', () => {
    expect(checkQuestionNotEmpty({ questionId: 1, matrixQuestionId: null })).toBeNull();
    expect(checkQuestionNotEmpty({ questionId: null, matrixQuestionId: 2 })).toBeNull();
    expect(checkQuestionNotEmpty({ questionId: 1, matrixQuestionId: 2 })).toBe(
      'A label must be attached to only one question.',
    );
    expect(checkQuestionNotEmpty({ questionId: null, matrixQuestionId: null })).toBe(
      'A label must be attached to only one question.',
    );
  });
});

describe('getAnswerMatchingDomain (_get_answer_matching_domain, :936-942)', () => {
  test('matrix answers match the row and the column', () => {
    expect(
      getAnswerMatchingDomain({
        questionType: 'matrix',
        questionId: 1,
        answerId: 2,
        rowId: 3,
      }),
    ).toEqual([
      '&',
      '&',
      ['question_id', '=', 1],
      ['matrix_row_id', '=', 3],
      ['suggested_answer_id', '=', 2],
    ]);
  });

  test('choice answers match the question and the answer', () => {
    // test_survey_results.py:54-124 filters matrix and choice answers by these
    // domains through the controller.
    expect(
      getAnswerMatchingDomain({
        questionType: 'multiple_choice',
        questionId: 1,
        answerId: 2,
        rowId: null,
      }),
    ).toEqual(['&', ['question_id', '=', 1], ['suggested_answer_id', '=', 2]]);
    expect(
      getAnswerMatchingDomain({
        questionType: 'simple_choice',
        questionId: 1,
        answerId: 2,
        rowId: null,
      }),
    ).toEqual(['&', ['question_id', '=', 1], ['suggested_answer_id', '=', 2]]);
  });

  test('other question types match nothing', () => {
    expect(
      getAnswerMatchingDomain({
        questionType: 'text_box',
        questionId: 1,
        answerId: 2,
        rowId: null,
      }),
    ).toEqual([]);
  });
});

describe('ANSWER_DEFAULTS (field defaults)', () => {
  test('the answer sequence default', () => {
    // survey_question.py:877
    expect(ANSWER_DEFAULTS).toEqual({ sequence: 10 });
  });
});
