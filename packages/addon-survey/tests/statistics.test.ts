import { describe, expect, test } from 'bun:test';
import {
  classifyMultipleChoiceAnswer,
  classifySimpleAnswer,
  classifySimpleChoiceAnswer,
  prepareUserInputStatistics,
  type StatisticsAnswerLine,
  type StatisticsQuestion,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee). Odoo cases: odoo-old/addons/survey/tests/test_survey.py
// (test_simple_choice_question_answer_result) and test_certification_flow.py.

function answerLine(overrides: Partial<StatisticsAnswerLine> = {}): StatisticsAnswerLine {
  return {
    questionId: 1n,
    answerType: 'suggestion',
    skipped: false,
    answerIsCorrect: false,
    suggestedAnswerId: null,
    ...overrides,
  };
}

function statsQuestion(overrides: Partial<StatisticsQuestion> = {}): StatisticsQuestion {
  return {
    id: 1n,
    pageTitle: null,
    questionType: 'simple_choice',
    isScoredQuestion: true,
    commentCountAsAnswer: false,
    suggestedAnswers: [],
    ...overrides,
  };
}

function suggested(id: bigint, isCorrect = false, answerScore = 0) {
  return { id, isCorrect, answerScore };
}

describe('classifySimpleChoiceAnswer', () => {
  const correctAnswerIds = new Set([2n, 3n]);
  const incorrectScoredAnswerIds = new Set([4n]);

  test('a correct answer, even not the best, is correct', () => {
    // test_survey.py test_simple_choice_question_answer_result: a_02 (5) and
    // a_03 (10) are both correct.
    expect(
      classifySimpleChoiceAnswer({
        line: answerLine({ suggestedAnswerId: 2n }),
        correctAnswerIds,
        incorrectScoredAnswerIds,
      }),
    ).toBe('correct');
    expect(
      classifySimpleChoiceAnswer({
        line: answerLine({ suggestedAnswerId: 3n }),
        correctAnswerIds,
        incorrectScoredAnswerIds,
      }),
    ).toBe('correct');
  });

  test('an incorrect answer with a positive score is partial', () => {
    // a_04 is not correct but scores 5.
    expect(
      classifySimpleChoiceAnswer({
        line: answerLine({ suggestedAnswerId: 4n }),
        correctAnswerIds,
        incorrectScoredAnswerIds,
      }),
    ).toBe('partial');
  });

  test('an incorrect answer without score is incorrect', () => {
    // a_01 is not correct and scores 0.
    expect(
      classifySimpleChoiceAnswer({
        line: answerLine({ suggestedAnswerId: 1n }),
        correctAnswerIds,
        incorrectScoredAnswerIds,
      }),
    ).toBe('incorrect');
  });

  test('a skipped or missing answer is skipped', () => {
    expect(
      classifySimpleChoiceAnswer({
        line: answerLine({ skipped: true, suggestedAnswerId: 2n }),
        correctAnswerIds,
        incorrectScoredAnswerIds,
      }),
    ).toBe('skipped');
    expect(
      classifySimpleChoiceAnswer({ line: null, correctAnswerIds, incorrectScoredAnswerIds }),
    ).toBe('skipped');
  });
});

describe('classifyMultipleChoiceAnswer', () => {
  const correctAnswerIds = new Set([1n, 2n, 3n]);

  test('all the correct answers is correct', () => {
    expect(
      classifyMultipleChoiceAnswer({
        lines: [
          answerLine({ suggestedAnswerId: 1n, answerIsCorrect: true }),
          answerLine({ suggestedAnswerId: 2n, answerIsCorrect: true }),
          answerLine({ suggestedAnswerId: 3n, answerIsCorrect: true }),
        ],
        correctAnswerIds,
      }),
    ).toBe('correct');
  });

  test('a non-empty proper subset is partial', () => {
    // test_certification_flow.py: q05 selects 3 of the 4 correct answers.
    expect(
      classifyMultipleChoiceAnswer({
        lines: [
          answerLine({ suggestedAnswerId: 1n, answerIsCorrect: true }),
          answerLine({ suggestedAnswerId: 2n, answerIsCorrect: true }),
        ],
        correctAnswerIds,
      }),
    ).toBe('partial');
  });

  test('no correct answer but a wrong one is incorrect', () => {
    expect(
      classifyMultipleChoiceAnswer({
        lines: [answerLine({ suggestedAnswerId: 9n, answerIsCorrect: false })],
        correctAnswerIds,
      }),
    ).toBe('incorrect');
  });

  test('no line is skipped, and a skipped correct line does not count', () => {
    expect(classifyMultipleChoiceAnswer({ lines: [], correctAnswerIds })).toBe('skipped');
    expect(
      classifyMultipleChoiceAnswer({
        lines: [answerLine({ suggestedAnswerId: 1n, answerIsCorrect: true, skipped: true })],
        correctAnswerIds,
      }),
    ).toBe('skipped');
  });

  test('a correct answer repeated is still one id', () => {
    expect(
      classifyMultipleChoiceAnswer({
        lines: [
          answerLine({ suggestedAnswerId: 1n, answerIsCorrect: true }),
          answerLine({ suggestedAnswerId: 1n, answerIsCorrect: true }),
        ],
        correctAnswerIds: new Set([1n]),
      }),
    ).toBe('correct');
  });
});

describe('classifySimpleAnswer', () => {
  test('skipped, correct, incorrect, and no line is incorrect', () => {
    // survey_user_input.py:514-524: an empty recordset reads as not skipped.
    expect(classifySimpleAnswer(answerLine({ skipped: true }))).toBe('skipped');
    expect(classifySimpleAnswer(answerLine({ answerIsCorrect: true }))).toBe('correct');
    expect(classifySimpleAnswer(answerLine({ answerIsCorrect: false }))).toBe('incorrect');
    expect(classifySimpleAnswer(null)).toBe('incorrect');
  });
});

describe('prepareUserInputStatistics', () => {
  test('one randomized question answered correctly', () => {
    // test_certification_flow.py:274-300: bySection Page 1, one correct.
    const statistics = prepareUserInputStatistics({
      questions: [
        statsQuestion({
          pageTitle: 'Page 1',
          suggestedAnswers: [suggested(1n, true, 1), suggested(2n)],
        }),
      ],
      lines: [answerLine({ suggestedAnswerId: 1n, answerIsCorrect: true })],
    });
    expect(statistics.bySection).toEqual({
      'Page 1': { questionCount: 1, correct: 1, partial: 0, incorrect: 0, skipped: 0 },
    });
    expect(statistics.totals).toEqual([
      { text: 'Correct', count: 1 },
      { text: 'Partially', count: 0 },
      { text: 'Incorrect', count: 0 },
      { text: 'Unanswered', count: 0 },
    ]);
  });

  test('counts each bucket and only scored questions', () => {
    const statistics = prepareUserInputStatistics({
      questions: [
        statsQuestion({ id: 1n, pageTitle: 'A', suggestedAnswers: [suggested(11n, true, 1)] }),
        statsQuestion({ id: 2n, pageTitle: 'A', suggestedAnswers: [suggested(21n)] }),
        statsQuestion({
          id: 3n,
          pageTitle: 'B',
          questionType: 'multiple_choice',
          suggestedAnswers: [suggested(31n, true, 1), suggested(32n, true, 1)],
        }),
        statsQuestion({ id: 4n, pageTitle: 'B', questionType: 'numerical_box' }),
        statsQuestion({
          id: 5n,
          pageTitle: 'B',
          isScoredQuestion: false,
          suggestedAnswers: [suggested(51n, true, 1)],
        }),
      ],
      lines: [
        answerLine({ questionId: 1n, suggestedAnswerId: 11n, answerIsCorrect: true }),
        answerLine({ questionId: 2n, suggestedAnswerId: 21n, answerIsCorrect: false }),
        answerLine({ questionId: 3n, suggestedAnswerId: 31n, answerIsCorrect: true }),
        answerLine({ questionId: 4n, answerType: null, skipped: true }),
        answerLine({ questionId: 5n, suggestedAnswerId: 51n, answerIsCorrect: true }),
      ],
    });
    expect(statistics.bySection).toEqual({
      A: { questionCount: 2, correct: 1, partial: 0, incorrect: 1, skipped: 0 },
      B: { questionCount: 2, correct: 0, partial: 1, incorrect: 0, skipped: 1 },
    });
    expect(statistics.totals).toEqual([
      { text: 'Correct', count: 1 },
      { text: 'Partially', count: 1 },
      { text: 'Incorrect', count: 1 },
      { text: 'Unanswered', count: 1 },
    ]);
  });

  test('a comment is a line only when the question counts comments as answers', () => {
    // survey_user_input.py:405-407 filters char_box lines.
    const questions = [
      statsQuestion({ questionType: 'numerical_box', commentCountAsAnswer: false }),
      statsQuestion({
        id: 2n,
        pageTitle: 'P',
        questionType: 'numerical_box',
        commentCountAsAnswer: true,
      }),
    ];
    const lines = [
      answerLine({ questionId: 1n, answerType: 'char_box', answerIsCorrect: true }),
      answerLine({ questionId: 2n, answerType: 'char_box', answerIsCorrect: true }),
    ];
    const statistics = prepareUserInputStatistics({ questions, lines });
    expect(statistics.totals).toEqual([
      { text: 'Correct', count: 1 },
      { text: 'Partially', count: 0 },
      { text: 'Incorrect', count: 1 },
      { text: 'Unanswered', count: 0 },
    ]);
  });

  test('a question without a page is Uncategorized', () => {
    const statistics = prepareUserInputStatistics({
      questions: [statsQuestion({ pageTitle: null })],
      lines: [],
    });
    expect(Object.keys(statistics.bySection)).toEqual(['Uncategorized']);
  });
});
