import { describe, expect, test } from 'bun:test';
import { QUIZ_RESET_VALUES, canResetQuiz, getQuizAnswersDetails, planQuizSubmit } from '../index';
import type { QuizAnswerDetail } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_track_quiz/controllers/
// event_track_quiz.py (pinned 67611077d3ee). The reference addon has no tests;
// the cases transcribe the controller decisions.

const answer = (
  values: Partial<QuizAnswerDetail> & { id: bigint; questionId: bigint },
): QuizAnswerDetail => ({
  awardedPoints: 0,
  isCorrect: false,
  comment: null,
  correctAnswerText: null,
  ...values,
});

describe('getQuizAnswersDetails', () => {
  test('one answer per question is required', () => {
    // _get_quiz_answers_details :72-73: mapped question ids against the count.
    expect(
      getQuizAnswersDetails({
        questionsCount: 2,
        answers: [answer({ id: 1n, questionId: 10n }), answer({ id: 2n, questionId: 10n })],
      }),
    ).toEqual({ error: 'quiz_incomplete' });
  });

  test('a complete quiz sums the awarded points', () => {
    // :75-81.
    expect(
      getQuizAnswersDetails({
        questionsCount: 2,
        answers: [
          answer({ id: 1n, questionId: 10n, awardedPoints: 2 }),
          answer({ id: 2n, questionId: 11n, awardedPoints: 1 }),
        ],
      }),
    ).toEqual({
      userAnswers: [
        answer({ id: 1n, questionId: 10n, awardedPoints: 2 }),
        answer({ id: 2n, questionId: 11n, awardedPoints: 1 }),
      ],
      points: 3,
    });
  });

  test('a quiz without questions and answers is complete', () => {
    expect(getQuizAnswersDetails({ questionsCount: 0, answers: [] })).toEqual({
      userAnswers: [],
      points: 0,
    });
  });
});

describe('planQuizSubmit', () => {
  test('a completed quiz refuses a resubmission', () => {
    // event_track_quiz_submit :21-23.
    expect(
      planQuizSubmit({ quizCompleted: true, answersDetails: { error: 'quiz_incomplete' } }),
    ).toEqual({
      error: 'track_quiz_done',
    });
  });

  test('forwards an incomplete quiz', () => {
    // :26-28.
    expect(
      planQuizSubmit({ quizCompleted: false, answersDetails: { error: 'quiz_incomplete' } }),
    ).toEqual({
      error: 'quiz_incomplete',
    });
  });

  test('a valid quiz writes the result and returns the correction', () => {
    // :30-47.
    const details = getQuizAnswersDetails({
      questionsCount: 2,
      answers: [
        answer({
          id: 1n,
          questionId: 10n,
          awardedPoints: 2,
          isCorrect: true,
          comment: 'well done',
          correctAnswerText: 'Paris',
        }),
        answer({ id: 2n, questionId: 11n, awardedPoints: 0 }),
      ],
    });
    expect(planQuizSubmit({ quizCompleted: false, answersDetails: details })).toEqual({
      write: { quizCompleted: true, quizPoints: 2 },
      result: {
        answers: {
          '10': {
            awardedPoints: 2,
            correctAnswer: 'Paris',
            isCorrect: true,
            comment: 'well done',
          },
          '11': {
            awardedPoints: 0,
            correctAnswer: null,
            isCorrect: false,
            comment: null,
          },
        },
        quizCompleted: true,
        quizPoints: 2,
      },
    });
  });
});

describe('canResetQuiz', () => {
  test('event managers always reset, others only a repeatable quiz', () => {
    // quiz_reset :56-57.
    expect(canResetQuiz({ isEventManager: true, repeatable: false })).toBe(true);
    expect(canResetQuiz({ isEventManager: false, repeatable: true })).toBe(true);
    expect(canResetQuiz({ isEventManager: false, repeatable: false })).toBe(false);
  });

  test('the reset write clears completion and points', () => {
    // :60-63.
    expect(QUIZ_RESET_VALUES).toEqual({ quizCompleted: false, quizPoints: 0 });
  });
});
