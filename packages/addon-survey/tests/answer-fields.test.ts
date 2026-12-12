import { describe, expect, test } from 'bun:test';
import {
  checkAnswerTypeSkipped,
  getAnswerLineMatchingDomain,
  getAnswerValue,
  type AnswerLineValues,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee). Odoo cases: odoo-old/addons/survey/tests/test_survey_results.py
// (results filters).

function line(overrides: Partial<AnswerLineValues> = {}): AnswerLineValues {
  return {
    answerType: null,
    skipped: false,
    valueCharBox: null,
    valueTextBox: null,
    valueNumericalBox: null,
    valueScale: null,
    valueDate: null,
    valueDatetime: null,
    suggestedAnswerId: null,
    suggestedAnswerValue: null,
    suggestedAnswerScore: 0,
    suggestedAnswerIsCorrect: false,
    ...overrides,
  };
}

describe('checkAnswerTypeSkipped', () => {
  const base = {
    answerType: null,
    skipped: false,
    valueCharBox: null,
    valueTextBox: null,
    valueNumericalBox: null,
    valueScale: null,
    valueDate: null,
    valueDatetime: null,
    suggestedAnswerId: null,
  } as const;

  test('skipped and answered are exclusive', () => {
    // survey_user_input.py:850-851.
    expect(checkAnswerTypeSkipped({ ...base, skipped: true, answerType: 'char_box' })).toBe(
      'A question can either be skipped or answered, not both.',
    );
    expect(checkAnswerTypeSkipped({ ...base, skipped: false })).toBe(
      'A question can either be skipped or answered, not both.',
    );
    expect(checkAnswerTypeSkipped({ ...base, skipped: true })).toBeNull();
  });

  test('an answered line needs a value of its type', () => {
    // survey_user_input.py:859-867.
    expect(checkAnswerTypeSkipped({ ...base, answerType: 'char_box' })).toBe(
      'The answer must be in the right type',
    );
    expect(checkAnswerTypeSkipped({ ...base, answerType: 'char_box', valueCharBox: '' })).toBe(
      'The answer must be in the right type',
    );
    expect(
      checkAnswerTypeSkipped({ ...base, answerType: 'char_box', valueCharBox: 'ok' }),
    ).toBeNull();
    expect(checkAnswerTypeSkipped({ ...base, answerType: 'suggestion' })).toBe(
      'The answer must be in the right type',
    );
    expect(
      checkAnswerTypeSkipped({ ...base, answerType: 'suggestion', suggestedAnswerId: 1n }),
    ).toBeNull();
    expect(checkAnswerTypeSkipped({ ...base, answerType: 'date' })).toBe(
      'The answer must be in the right type',
    );
    expect(
      checkAnswerTypeSkipped({ ...base, answerType: 'date', valueDate: '2023-10-16' }),
    ).toBeNull();
  });

  test('zero is allowed for numerical box and scale', () => {
    // survey_user_input.py:853-857.
    expect(
      checkAnswerTypeSkipped({ ...base, answerType: 'numerical_box', valueNumericalBox: 0 }),
    ).toBeNull();
    expect(checkAnswerTypeSkipped({ ...base, answerType: 'numerical_box' })).toBeNull();
    expect(checkAnswerTypeSkipped({ ...base, answerType: 'scale', valueScale: 0 })).toBeNull();
    // An unset Odoo integer reads as 0, so a scale without a value is allowed too.
    expect(checkAnswerTypeSkipped({ ...base, answerType: 'scale' })).toBeNull();
    expect(checkAnswerTypeSkipped({ ...base, answerType: 'scale', valueScale: 3 })).toBeNull();
  });
});

describe('getAnswerValue', () => {
  test('reads the field of the answer type', () => {
    // survey_user_input.py:892-907.
    expect(getAnswerValue(line({ answerType: 'char_box', valueCharBox: 'a' }))).toBe('a');
    expect(getAnswerValue(line({ answerType: 'text_box', valueTextBox: 'b' }))).toBe('b');
    expect(getAnswerValue(line({ answerType: 'numerical_box', valueNumericalBox: 2 }))).toBe(2);
    expect(getAnswerValue(line({ answerType: 'scale', valueScale: 4 }))).toBe(4);
    expect(getAnswerValue(line({ answerType: 'date', valueDate: '2023-10-16' }))).toBe(
      '2023-10-16',
    );
    expect(getAnswerValue(line({ answerType: 'suggestion', suggestedAnswerValue: 'Asia' }))).toBe(
      'Asia',
    );
    expect(getAnswerValue(line())).toBeNull();
  });
});

describe('getAnswerLineMatchingDomain', () => {
  test('text matches with ilike, other simple answers with equality', () => {
    // survey_user_input.py:869-890; test_survey_results.py filters lines.
    expect(
      getAnswerLineMatchingDomain({
        ...line({ answerType: 'char_box', valueCharBox: 'hello' }),
        questionId: 1n,
        suggestedAnswer: null,
      }),
    ).toEqual(['&', ['question_id', '=', 1n], ['value_char_box', 'ilike', 'hello']]);
    expect(
      getAnswerLineMatchingDomain({
        ...line({ answerType: 'numerical_box', valueNumericalBox: 5 }),
        questionId: 1n,
        suggestedAnswer: null,
      }),
    ).toEqual(['&', ['question_id', '=', 1n], ['value_numerical_box', '=', 5]]);
  });

  test('a suggested answer delegates to its own domain', () => {
    // survey_question.py:936-942.
    expect(
      getAnswerLineMatchingDomain({
        ...line({ answerType: 'suggestion' }),
        questionId: 1n,
        suggestedAnswer: {
          questionType: 'simple_choice',
          questionId: 1n,
          suggestedAnswerId: 9n,
          matrixRowId: null,
        },
      }),
    ).toEqual(['&', ['question_id', '=', 1n], ['suggested_answer_id', '=', 9n]]);
    expect(
      getAnswerLineMatchingDomain({
        ...line({ answerType: 'suggestion' }),
        questionId: 1n,
        suggestedAnswer: {
          questionType: 'matrix',
          questionId: 1n,
          suggestedAnswerId: 9n,
          matrixRowId: 7n,
        },
      }),
    ).toEqual([
      '&',
      '&',
      ['question_id', '=', 1n],
      ['matrix_row_id', '=', 7n],
      ['suggested_answer_id', '=', 9n],
    ]);
  });

  test('no answer type has no domain', () => {
    expect(
      getAnswerLineMatchingDomain({ ...line(), questionId: 1n, suggestedAnswer: null }),
    ).toEqual([]);
  });
});
