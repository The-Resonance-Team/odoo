import { describe, expect, test } from 'bun:test';
import {
  computeAnswerScore,
  type AnswerLineValues,
  type AnswerLineQuestionValues,
  type AnswerScoreContext,
} from '../index';

// Odoo 20 source: odoo-old/addons/survey/models/survey_user_input.py (pinned
// 67611077d3ee). Odoo cases: odoo-old/addons/survey/tests/test_survey.py
// (test_survey_time_limits_results, test_survey_session_leaderboard) and
// test_survey_results.py (results filters).

const START = '2023-07-07T12:00:00Z';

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

function question(overrides: Partial<AnswerLineQuestionValues> = {}): AnswerLineQuestionValues {
  return {
    id: 1n,
    questionType: 'simple_choice',
    answerScore: 0,
    answerNumericalBox: null,
    answerDate: null,
    answerDatetime: null,
    isTimeLimited: false,
    timeLimit: 0,
    ...overrides,
  };
}

function context(overrides: Partial<AnswerScoreContext> = {}): AnswerScoreContext {
  return { now: START, session: null, ...overrides };
}

function sessionAt(seconds: number, sessionQuestionId: bigint | null = 1n) {
  return {
    speedRating: true,
    isSessionAnswer: true,
    sessionQuestionId,
    sessionQuestionStartTime: START,
    now: new Date(Date.parse(START) + seconds * 1000).toISOString(),
  };
}

describe('computeAnswerScore', () => {
  test('a suggested answer carries its own score and correctness', () => {
    // test_survey.py test_survey_session_leaderboard: answer_score 0.125.
    expect(
      computeAnswerScore(
        line({
          answerType: 'suggestion',
          suggestedAnswerId: 3n,
          suggestedAnswerScore: 0.125,
          suggestedAnswerIsCorrect: true,
        }),
        question(),
        context(),
      ),
    ).toEqual({ answerIsCorrect: true, answerScore: 0.125 });
  });

  test('a wrong suggested answer keeps its (zero) score', () => {
    expect(
      computeAnswerScore(
        line({ answerType: 'suggestion', suggestedAnswerId: 4n, suggestedAnswerScore: 0 }),
        question(),
        context(),
      ),
    ).toEqual({ answerIsCorrect: false, answerScore: 0 });
  });

  test('speed rating: full score at 2 seconds, linear then half at the limit', () => {
    // test_survey.py test_survey_time_limits_results: time limit 60, score 5,
    // expected 5.0 at 2s, 3.75 at 31s, 2.5 at 61s.
    const correct = line({
      answerType: 'suggestion',
      suggestedAnswerId: 3n,
      suggestedAnswerScore: 5,
      suggestedAnswerIsCorrect: true,
    });
    const scored = question({ isTimeLimited: true, timeLimit: 60 });
    for (const [seconds, expected] of [
      [2, 5],
      [31, 3.75],
      [61, 2.5],
    ] as const) {
      const { now, ...session } = sessionAt(seconds);
      expect(computeAnswerScore(correct, scored, context({ now, session })).answerScore).toBe(
        expected,
      );
    }
  });

  test('speed rating: a wrong answer stays zero', () => {
    const wrong = line({
      answerType: 'suggestion',
      suggestedAnswerId: 4n,
      suggestedAnswerScore: 0,
    });
    const { now, ...session } = sessionAt(2);
    expect(
      computeAnswerScore(
        wrong,
        question({ isTimeLimited: true, timeLimit: 60 }),
        context({ now, session }),
      ).answerScore,
    ).toBe(0);
  });

  test('speed rating: a former question is halved', () => {
    // survey_user_input.py:838: the line question is no longer the session one.
    const correct = line({
      answerType: 'suggestion',
      suggestedAnswerId: 3n,
      suggestedAnswerScore: 5,
      suggestedAnswerIsCorrect: true,
    });
    const { now, ...session } = sessionAt(10, 2n);
    expect(
      computeAnswerScore(
        correct,
        question({ isTimeLimited: true, timeLimit: 60 }),
        context({ now, session }),
      ),
    ).toEqual({ answerIsCorrect: true, answerScore: 2.5 });
  });

  test('no speed rating leaves the score untouched', () => {
    const correct = line({
      answerType: 'suggestion',
      suggestedAnswerId: 3n,
      suggestedAnswerScore: 5,
      suggestedAnswerIsCorrect: true,
    });
    const { now, ...session } = sessionAt(50);
    expect(
      computeAnswerScore(
        correct,
        question({ isTimeLimited: true, timeLimit: 60 }),
        context({ now, session: { ...session, speedRating: false } }),
      ).answerScore,
    ).toBe(5);
  });

  test('a correct numerical answer scores the question', () => {
    // tests/common.py _create_one_question_per_type_with_scoring.
    const values = { answerType: 'numerical_box' as const, valueNumericalBox: 5 };
    expect(
      computeAnswerScore(
        line(values),
        question({ questionType: 'numerical_box', answerNumericalBox: 5, answerScore: 1 }),
        context(),
      ),
    ).toEqual({ answerIsCorrect: true, answerScore: 1 });
    expect(
      computeAnswerScore(
        line({ ...values, valueNumericalBox: 4 }),
        question({ questionType: 'numerical_box', answerNumericalBox: 5, answerScore: 1 }),
        context(),
      ),
    ).toEqual({ answerIsCorrect: false, answerScore: 0 });
  });

  test('a zero numerical answer is not scored, as Python truthiness does', () => {
    // survey_user_input.py:821: `if answer and answer == ...`.
    expect(
      computeAnswerScore(
        line({ answerType: 'numerical_box', valueNumericalBox: 0 }),
        question({ questionType: 'numerical_box', answerNumericalBox: 0, answerScore: 1 }),
        context(),
      ),
    ).toEqual({ answerIsCorrect: false, answerScore: 0 });
  });

  test('date and datetime answers compare to the correct answer', () => {
    expect(
      computeAnswerScore(
        line({ answerType: 'date', valueDate: '2023-10-16' }),
        question({ questionType: 'date', answerDate: '2023-10-16', answerScore: 2 }),
        context(),
      ),
    ).toEqual({ answerIsCorrect: true, answerScore: 2 });
    expect(
      computeAnswerScore(
        line({ answerType: 'datetime', valueDatetime: '2023-11-17T08:00:00Z' }),
        question({
          questionType: 'datetime',
          answerDatetime: '2023-11-17T08:00:00Z',
          answerScore: 3,
        }),
        context(),
      ),
    ).toEqual({ answerIsCorrect: true, answerScore: 3 });
    expect(
      computeAnswerScore(
        line({ answerType: 'date', valueDate: '2023-10-17' }),
        question({ questionType: 'date', answerDate: '2023-10-16', answerScore: 2 }),
        context(),
      ),
    ).toEqual({ answerIsCorrect: false, answerScore: 0 });
  });
});
