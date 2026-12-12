import { describe, expect, test } from 'bun:test';

import {
  getCorrectAnswers,
  getStatsSummaryDataChoice,
  type StatsDataValues,
  type StatisticsLine,
} from '../index';
function line(overrides: Partial<StatisticsLine> & Pick<StatisticsLine, 'id'>): StatisticsLine {
  return {
    userInputId: 1,
    skipped: false,
    answerType: 'suggestion',
    suggestedAnswerId: null,
    matrixRowId: null,
    valueScale: null,
    valueNumericalBox: null,
    valueCharBox: null,
    answerIsCorrect: false,
    ...overrides,
  };
}

describe('getStatsSummaryDataChoice (_get_stats_summary_data_choice, :784-800)', () => {
  const values: StatsDataValues = {
    questionType: 'multiple_choice',
    title: 'MC',
    lines: [
      line({ id: 1, userInputId: 100, suggestedAnswerId: 10, answerIsCorrect: true }),
      line({ id: 2, userInputId: 101, suggestedAnswerId: 10, answerIsCorrect: true }),
      line({ id: 3, userInputId: 101, suggestedAnswerId: 11, answerIsCorrect: true }),
      line({ id: 4, userInputId: 102, suggestedAnswerId: 10, answerIsCorrect: true }),
      line({ id: 5, userInputId: 102, suggestedAnswerId: 12, answerIsCorrect: false }),
    ],
    suggestedAnswers: [
      { id: 10, value: 'A', valueLabel: 'A', isCorrect: true },
      { id: 11, value: 'B', valueLabel: 'B', isCorrect: true },
    ],
    matrixRows: [],
    commentCountAsAnswer: false,
    scaleMin: 0,
    scaleMax: 0,
  };

  test('a strict subset is partial, anything else non-empty is right', () => {
    // Input 100 chose {10} and input 102 chose {10}: both strict subsets
    // of the correct answers {10, 11}; input 101 chose both: right.
    expect(getStatsSummaryDataChoice(values)).toEqual({
      rightAnswers: [10, 11],
      rightInputsCount: 1,
      partialInputsCount: 2,
    });
  });

  test('simple choice counts correct lines', () => {
    expect(
      getStatsSummaryDataChoice({
        ...values,
        questionType: 'simple_choice',
        lines: [
          line({ id: 1, userInputId: 100, answerIsCorrect: true }),
          line({ id: 2, userInputId: 101, answerIsCorrect: false }),
        ],
      }),
    ).toEqual({ rightAnswers: [10, 11], rightInputsCount: 1, partialInputsCount: 0 });
  });
});

describe('getCorrectAnswers (_get_correct_answers, :823-854)', () => {
  test('the Odoo expected answers', () => {
    // test_survey.py:718-730 (test_get_correct_answers): one scored question
    // per type; choice answers are searched by is_correct.
    const answers = getCorrectAnswers({
      questions: [
        {
          id: 1,
          questionType: 'numerical_box',
          answerNumericalBox: 5,
          answerDate: null,
          answerDatetime: null,
        },
        {
          id: 2,
          questionType: 'date',
          answerNumericalBox: null,
          answerDate: '2023-10-16',
          answerDatetime: null,
        },
        {
          id: 3,
          questionType: 'datetime',
          answerNumericalBox: null,
          answerDate: null,
          answerDatetime: '2023-11-17 08:00:00',
        },
        {
          id: 4,
          questionType: 'simple_choice',
          answerNumericalBox: null,
          answerDate: null,
          answerDatetime: null,
        },
        {
          id: 5,
          questionType: 'multiple_choice',
          answerNumericalBox: null,
          answerDate: null,
          answerDatetime: null,
        },
        {
          id: 6,
          questionType: 'matrix',
          answerNumericalBox: null,
          answerDate: null,
          answerDatetime: null,
        },
      ],
      // The search_read result is already filtered on is_correct.
      suggestedAnswers: [
        { questionId: 4, id: 41 },
        { questionId: 5, id: 51 },
        { questionId: 5, id: 52 },
      ],
    });
    expect(answers).toEqual({
      1: 5,
      2: '10/16/2023',
      3: '11/17/2023 08:00:00 AM',
      4: [41],
      5: [51, 52],
    });
  });
});
