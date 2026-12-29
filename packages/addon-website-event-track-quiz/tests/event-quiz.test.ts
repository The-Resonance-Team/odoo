import { describe, expect, test } from 'bun:test';
import {
  EVENT_QUIZ_ANSWER_DEFAULTS,
  EVENT_QUIZ_ANSWER_FIELDS,
  EVENT_QUIZ_ANSWER_ORDER,
  EVENT_QUIZ_DEFAULTS,
  EVENT_QUIZ_FIELDS,
  EVENT_QUIZ_QUESTION_FIELDS,
  EVENT_QUIZ_QUESTION_ORDER,
  checkAnswersIntegrity,
  computeCorrectAnswerIds,
  computeQuestionAwardedPoints,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_track_quiz/models/event_quiz.py
// (pinned 67611077d3ee). The reference addon has no tests; the cases
// transcribe the computes and the constraint.

describe('computeQuestionAwardedPoints', () => {
  test('sums the points of every answer, correct or not', () => {
    // _compute_awarded_points :34-37.
    expect(
      computeQuestionAwardedPoints([
        { awardedPoints: 2 },
        { awardedPoints: 0 },
        { awardedPoints: 3 },
      ]),
    ).toBe(5);
  });

  test('no answers is zero', () => {
    expect(computeQuestionAwardedPoints([])).toBe(0);
  });
});

describe('computeCorrectAnswerIds', () => {
  test('keeps only the answers flagged correct', () => {
    // _compute_correct_answer_id :39-42.
    expect(
      computeCorrectAnswerIds([
        { id: 1n, awardedPoints: 1, isCorrect: false },
        { id: 2n, awardedPoints: 1, isCorrect: true },
      ]),
    ).toEqual([2n]);
  });

  test('no correct answer is an empty list', () => {
    expect(computeCorrectAnswerIds([{ id: 1n, awardedPoints: 0, isCorrect: false }])).toEqual([]);
  });
});

describe('checkAnswersIntegrity', () => {
  test('a question needs exactly one correct answer', () => {
    // _check_answers_integrity :44-50.
    expect(
      checkAnswersIntegrity({ questionName: 'Q1', answerCount: 3, correctAnswerCount: 0 }),
    ).toBe('Question "Q1" must have 1 correct answer to be valid.');
    expect(
      checkAnswersIntegrity({ questionName: 'Q1', answerCount: 3, correctAnswerCount: 2 }),
    ).toBe('Question "Q1" must have 1 correct answer to be valid.');
  });

  test('a question needs at least two answers', () => {
    expect(
      checkAnswersIntegrity({ questionName: 'Q1', answerCount: 1, correctAnswerCount: 1 }),
    ).toBe('Question "Q1" must have 1 correct answer and at least 1 incorrect answer to be valid.');
  });

  test('one correct and one incorrect answer is valid', () => {
    expect(
      checkAnswersIntegrity({ questionName: 'Q1', answerCount: 2, correctAnswerCount: 1 }),
    ).toBeNull();
    expect(
      checkAnswersIntegrity({ questionName: 'Q1', answerCount: 5, correctAnswerCount: 1 }),
    ).toBeNull();
  });
});

describe('event.quiz field metadata', () => {
  test('field lists, orders and defaults', () => {
    // event_quiz.py:8-19, :25-32, :53-67.
    expect(EVENT_QUIZ_FIELDS).toContain('repeatable');
    expect(EVENT_QUIZ_FIELDS).toContain('event_track_id');
    expect(EVENT_QUIZ_DEFAULTS).toEqual({ repeatable: false });
    expect(EVENT_QUIZ_QUESTION_FIELDS).toContain('awarded_points');
    expect(EVENT_QUIZ_QUESTION_ORDER).toBe('quiz_id, sequence, id');
    expect(EVENT_QUIZ_ANSWER_FIELDS).toContain('text_value');
    expect(EVENT_QUIZ_ANSWER_ORDER).toBe('question_id, sequence, id');
    expect(EVENT_QUIZ_ANSWER_DEFAULTS).toEqual({ isCorrect: false, awardedPoints: 0 });
  });
});
