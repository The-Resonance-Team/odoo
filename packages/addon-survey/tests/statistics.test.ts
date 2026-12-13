import { describe, expect, test } from 'bun:test';

import type { StatisticLine, StatisticQuestion, StatisticsResult } from '../statistics';
import { prepareStatistics } from '../statistics';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee)
//   _prepare_statistics                    :389-489
//   _multiple_choice_question_answer_result :491-501
//   _simple_choice_question_answer_result   :503-512
//   _simple_question_answer_result         :514-524
// Odoo cases: odoo-old/addons/survey/tests/test_survey.py
//   test_simple_choice_question_answer_result :366-428

const answer = (id: number, isCorrect = false, answerScore = 0) => ({
  id,
  isCorrect,
  answerScore,
});

const question = (values: Partial<StatisticQuestion> = {}): StatisticQuestion => ({
  id: 1,
  questionType: 'simple_choice',
  isScoredQuestion: true,
  pageTitle: null,
  commentCountAsAnswer: false,
  suggestedAnswers: [],
  ...values,
});

const line = (values: Partial<StatisticLine> = {}): StatisticLine => ({
  questionId: 1,
  answerType: 'suggestion',
  suggestedAnswerId: null,
  skipped: false,
  answerIsCorrect: false,
  ...values,
});

const counts = (result: StatisticsResult): Record<string, number> =>
  Object.fromEntries(result.totals.map((total) => [total.text, total.count]));

describe('prepareStatistics (_prepare_statistics, :389-489)', () => {
  // test_simple_choice_question_answer_result: answers a01 (0, no), a02 (5,
  // correct), a03 (10, correct), a04 (5, no).
  const choiceQuestion = question({
    suggestedAnswers: [answer(1), answer(2, true, 5), answer(3, true, 10), answer(4, false, 5)],
  });

  test('an incorrect answer without score is incorrect (test_simple_choice_question_answer_result)', () => {
    expect(
      counts(
        prepareStatistics({
          predefinedQuestions: [choiceQuestion],
          lines: [line({ suggestedAnswerId: 1 })],
        }),
      ),
    ).toEqual({ Correct: 0, Partially: 0, Incorrect: 1, Unanswered: 0 });
  });

  test('a correct answer with a positive score is correct', () => {
    expect(
      counts(
        prepareStatistics({
          predefinedQuestions: [choiceQuestion],
          lines: [line({ suggestedAnswerId: 2 })],
        }),
      ),
    ).toEqual({ Correct: 1, Partially: 0, Incorrect: 0, Unanswered: 0 });
    expect(
      counts(
        prepareStatistics({
          predefinedQuestions: [choiceQuestion],
          lines: [line({ suggestedAnswerId: 3 })],
        }),
      ),
    ).toEqual({ Correct: 1, Partially: 0, Incorrect: 0, Unanswered: 0 });
  });

  test('a wrong answer with a positive score is partial', () => {
    expect(
      counts(
        prepareStatistics({
          predefinedQuestions: [choiceQuestion],
          lines: [line({ suggestedAnswerId: 4 })],
        }),
      ),
    ).toEqual({ Correct: 0, Partially: 1, Incorrect: 0, Unanswered: 0 });
  });

  test('a skipped simple choice answer is unanswered', () => {
    expect(
      counts(
        prepareStatistics({
          predefinedQuestions: [choiceQuestion],
          lines: [line({ suggestedAnswerId: 1, skipped: true })],
        }),
      ),
    ).toEqual({ Correct: 0, Partially: 0, Incorrect: 0, Unanswered: 1 });
  });

  const multipleQuestion = question({
    questionType: 'multiple_choice',
    suggestedAnswers: [answer(1, true), answer(2, true), answer(3)],
  });

  test('a multi choice compares the selected correct answers as a set', () => {
    const result = (lines: StatisticLine[]) =>
      counts(prepareStatistics({ predefinedQuestions: [multipleQuestion], lines }));
    expect(
      result([
        line({ suggestedAnswerId: 1, answerIsCorrect: true }),
        line({ suggestedAnswerId: 2, answerIsCorrect: true }),
      ]),
    ).toEqual({ Correct: 1, Partially: 0, Incorrect: 0, Unanswered: 0 });
    expect(result([line({ suggestedAnswerId: 1, answerIsCorrect: true })])).toEqual({
      Correct: 0,
      Partially: 1,
      Incorrect: 0,
      Unanswered: 0,
    });
    expect(result([line({ suggestedAnswerId: 3 })])).toEqual({
      Correct: 0,
      Partially: 0,
      Incorrect: 1,
      Unanswered: 0,
    });
    expect(result([])).toEqual({ Correct: 0, Partially: 0, Incorrect: 0, Unanswered: 1 });
  });

  test('a multi choice without correct answers is never correct', () => {
    expect(
      counts(
        prepareStatistics({
          predefinedQuestions: [
            question({ questionType: 'multiple_choice', suggestedAnswers: [answer(1)] }),
          ],
          lines: [line({ suggestedAnswerId: 1, answerIsCorrect: true })],
        }),
      ),
    ).toEqual({ Correct: 0, Partially: 0, Incorrect: 0, Unanswered: 1 });
  });

  test('a simple question is correct, incorrect or skipped', () => {
    const simple = question({ questionType: 'text_box' });
    const result = (lines: StatisticLine[]) =>
      counts(prepareStatistics({ predefinedQuestions: [simple], lines }));
    expect(result([line({ answerType: 'text_box', skipped: true })])).toEqual({
      Correct: 0,
      Partially: 0,
      Incorrect: 0,
      Unanswered: 1,
    });
    expect(result([line({ answerType: 'text_box', answerIsCorrect: true })])).toEqual({
      Correct: 1,
      Partially: 0,
      Incorrect: 0,
      Unanswered: 0,
    });
    expect(result([line({ answerType: 'text_box' })])).toEqual({
      Correct: 0,
      Partially: 0,
      Incorrect: 1,
      Unanswered: 0,
    });
    // An empty recordset reads False for skipped and correct: it counts as incorrect.
    expect(result([])).toEqual({ Correct: 0, Partially: 0, Incorrect: 1, Unanswered: 0 });
  });

  test('a char box line only counts when the question counts comments as answers', () => {
    const ignored = prepareStatistics({
      predefinedQuestions: [question({ questionType: 'text_box', commentCountAsAnswer: false })],
      lines: [line({ answerType: 'char_box', answerIsCorrect: true })],
    });
    expect(counts(ignored)).toEqual({ Correct: 0, Partially: 0, Incorrect: 1, Unanswered: 0 });

    const counted = prepareStatistics({
      predefinedQuestions: [question({ questionType: 'text_box', commentCountAsAnswer: true })],
      lines: [line({ answerType: 'char_box', answerIsCorrect: true })],
    });
    expect(counts(counted)).toEqual({ Correct: 1, Partially: 0, Incorrect: 0, Unanswered: 0 });
  });

  test('sections group by page title, Uncategorized when empty', () => {
    const result = prepareStatistics({
      predefinedQuestions: [
        question({ id: 1, pageTitle: 'Math', questionType: 'text_box' }),
        question({ id: 2, pageTitle: null, questionType: 'text_box' }),
      ],
      lines: [
        line({ questionId: 1, answerType: 'text_box', answerIsCorrect: true }),
        line({ questionId: 2, answerType: 'text_box' }),
      ],
    });
    expect(Object.keys(result.bySection)).toEqual(['Math', 'Uncategorized']);
    expect(result.bySection.Math).toEqual({
      questionCount: 1,
      correct: 1,
      partial: 0,
      incorrect: 0,
      skipped: 0,
    });
    expect(result.bySection.Uncategorized?.incorrect).toBe(1);
  });

  test('an unscored or duplicate predefined question is ignored', () => {
    const result = prepareStatistics({
      predefinedQuestions: [
        question({ id: 1, isScoredQuestion: false }),
        question({ id: 2, questionType: 'text_box' }),
        question({ id: 2, questionType: 'text_box' }),
      ],
      lines: [line({ questionId: 2, answerType: 'text_box', answerIsCorrect: true })],
    });
    expect(result.bySection.Uncategorized?.questionCount).toBe(1);
    expect(counts(result)).toEqual({ Correct: 1, Partially: 0, Incorrect: 0, Unanswered: 0 });
  });
});
