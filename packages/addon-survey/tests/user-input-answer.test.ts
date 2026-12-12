import { describe, expect, test } from 'bun:test';

import type { AnswerScoreInput } from '../index';
import {
  checkUserInputAnswerTypeSkipped,
  computeAnswerMatchingDomain,
  computeUserInputAnswerScore,
  computeAnswerValue,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _compute_answer_score       :786-845
//   _check_answer_type_skipped  :847-867
//   _get_answer_matching_domain :869-891
//   _get_answer_value           :892-907
// Odoo cases: odoo-old/addons/survey/tests/test_survey.py
//   test_survey_time_limits_results :1002-1047 (speed rated scores)

const score = (
  values: Partial<AnswerScoreInput>,
): { answerIsCorrect: boolean; answerScore: number } =>
  computeUserInputAnswerScore({
    answerType: 'suggestion',
    questionType: 'simple_choice',
    questionScore: 0,
    ...values,
  });

describe('computeAnswerScore (_compute_answer_score, :786-845)', () => {
  const start = new Date('2023-07-07T12:00:00Z');
  const speed = (now: Date) => ({
    enabled: true,
    isSessionAnswer: true,
    questionIsTimeLimited: true,
    timeLimit: 60,
    sessionQuestionStartTime: start,
    sessionQuestionId: 1,
    questionId: 1,
    now,
  });

  test('a choice takes the suggested answer score and correctness', () => {
    expect(score({ suggestedAnswer: { score: 5, isCorrect: true } })).toEqual({
      answerIsCorrect: true,
      answerScore: 5,
    });
  });

  test('a suggestion without an answer scores zero', () => {
    expect(score({ suggestedAnswer: null })).toEqual({ answerIsCorrect: false, answerScore: 0 });
  });

  test('the speed rating halves a late answer (test_survey_time_limits_results)', () => {
    const base = { suggestedAnswer: { score: 5, isCorrect: true } };
    // 61 seconds for a 60 second limit: the remaining time is negative.
    expect(
      score({ ...base, speedRating: speed(new Date('2023-07-07T12:01:01Z')) }).answerScore,
    ).toBe(2.5);
    // 31 seconds: half the time, a quarter... a linear 50% to 100% of the half.
    expect(
      score({ ...base, speedRating: speed(new Date('2023-07-07T12:00:31Z')) }).answerScore,
    ).toBe(3.75);
    // Within the two second grace: the full score.
    expect(
      score({ ...base, speedRating: speed(new Date('2023-07-07T12:00:02Z')) }).answerScore,
    ).toBe(5);
  });

  test('a wrong answer never earns a speed bonus', () => {
    expect(
      score({
        suggestedAnswer: { score: 0, isCorrect: false },
        speedRating: speed(new Date('2023-07-07T12:00:02Z')),
      }),
    ).toEqual({ answerIsCorrect: false, answerScore: 0 });
  });

  test('an answer on another question is halved', () => {
    expect(
      score({
        suggestedAnswer: { score: 5, isCorrect: true },
        speedRating: { ...speed(new Date('2023-07-07T12:00:03Z')), questionId: 2 },
      }).answerScore,
    ).toBe(2.5);
  });

  test('a numerical answer compares to the question answer', () => {
    const numerical: Partial<AnswerScoreInput> = {
      answerType: 'numerical_box',
      questionType: 'numerical_box',
      answerValue: 5,
      questionNumericalBox: 5,
      questionScore: 2,
    };
    expect(score(numerical)).toEqual({ answerIsCorrect: true, answerScore: 2 });
    // A zero answer is falsy in Python, even against a zero question answer.
    expect(score({ ...numerical, answerValue: 0, questionNumericalBox: 0 })).toEqual({
      answerIsCorrect: false,
      answerScore: 0,
    });
  });
});

describe('checkAnswerTypeSkipped (_check_answer_type_skipped, :847-867)', () => {
  const line = (values: Partial<Parameters<typeof checkUserInputAnswerTypeSkipped>[0]>) =>
    checkUserInputAnswerTypeSkipped({
      skipped: false,
      answerType: null,
      numericalBox: null,
      scale: null,
      suggestedAnswerId: null,
      charBox: null,
      textBox: null,
      date: null,
      datetime: null,
      ...values,
    });

  test('a line is either skipped or answered', () => {
    expect(line({ skipped: true })).toBeNull();
    expect(line({ skipped: false })).toBe(
      'A question can either be skipped or answered, not both.',
    );
    expect(line({ skipped: true, answerType: 'char_box', charBox: 'x' })).toBe(
      'A question can either be skipped or answered, not both.',
    );
  });

  test('a zero numerical or scale answer is allowed', () => {
    expect(line({ answerType: 'numerical_box', numericalBox: 0 })).toBeNull();
    expect(line({ answerType: 'scale', scale: 0 })).toBeNull();
  });

  test('an answered line needs its matching value', () => {
    expect(line({ answerType: 'suggestion', suggestedAnswerId: 3 })).toBeNull();
    expect(line({ answerType: 'suggestion' })).toBe('The answer must be in the right type');
    expect(line({ answerType: 'char_box', charBox: '' })).toBe(
      'The answer must be in the right type',
    );
    expect(line({ answerType: 'text_box', textBox: 'ok' })).toBeNull();
  });
});

describe('computeAnswerMatchingDomain (_get_answer_matching_domain, :869-891)', () => {
  test('a simple answer matches its value field and operator', () => {
    expect(
      computeAnswerMatchingDomain({
        answerType: 'char_box',
        questionId: 7,
        answerValue: 'abc',
        suggestedAnswer: null,
        matrixRowId: null,
      }),
    ).toEqual(['&', ['question_id', '=', 7], ['value_char_box', 'ilike', 'abc']]);
    expect(
      computeAnswerMatchingDomain({
        answerType: 'numerical_box',
        questionId: 7,
        answerValue: 3,
        suggestedAnswer: null,
        matrixRowId: null,
      }),
    ).toEqual(['&', ['question_id', '=', 7], ['value_numerical_box', '=', 3]]);
  });

  test('a suggestion delegates to its answer (survey_question.py:936-942)', () => {
    const suggestedAnswer = { id: 3, questionId: 5, questionType: 'simple_choice' };
    expect(
      computeAnswerMatchingDomain({
        answerType: 'suggestion',
        questionId: 5,
        answerValue: 'SChoice0',
        suggestedAnswer,
        matrixRowId: null,
      }),
    ).toEqual(['&', ['question_id', '=', 5], ['suggested_answer_id', '=', 3]]);
    expect(
      computeAnswerMatchingDomain({
        answerType: 'suggestion',
        questionId: 5,
        answerValue: 'Column0',
        suggestedAnswer: { ...suggestedAnswer, questionType: 'matrix' },
        matrixRowId: 9,
      }),
    ).toEqual([
      '&',
      '&',
      ['question_id', '=', 5],
      ['matrix_row_id', '=', 9],
      ['suggested_answer_id', '=', 3],
    ]);
    expect(
      computeAnswerMatchingDomain({
        answerType: 'suggestion',
        questionId: 5,
        answerValue: 'x',
        suggestedAnswer: { ...suggestedAnswer, questionType: 'text_box' },
        matrixRowId: null,
      }),
    ).toEqual([]);
  });

  test('no answer type gives Odoo None', () => {
    expect(
      computeAnswerMatchingDomain({
        answerType: null,
        questionId: 7,
        answerValue: null,
        suggestedAnswer: null,
        matrixRowId: null,
      }),
    ).toBeNull();
  });
});

describe('computeAnswerValue (_get_answer_value, :892-907)', () => {
  const values = {
    charBox: 'c',
    textBox: 't',
    numericalBox: 1.5,
    scale: 3,
    date: new Date('2024-01-02T00:00:00Z'),
    datetime: new Date('2024-01-02T03:04:05Z'),
    suggestedAnswerValue: 'S',
  };

  test('each answer type reads its own field', () => {
    expect(computeAnswerValue({ ...values, answerType: 'char_box' })).toBe('c');
    expect(computeAnswerValue({ ...values, answerType: 'text_box' })).toBe('t');
    expect(computeAnswerValue({ ...values, answerType: 'numerical_box' })).toBe(1.5);
    expect(computeAnswerValue({ ...values, answerType: 'scale' })).toBe(3);
    expect(computeAnswerValue({ ...values, answerType: 'date' })).toEqual(values.date);
    expect(computeAnswerValue({ ...values, answerType: 'datetime' })).toEqual(values.datetime);
    expect(computeAnswerValue({ ...values, answerType: 'suggestion' })).toBe('S');
    expect(computeAnswerValue({ ...values, answerType: null })).toBeNull();
  });
});
