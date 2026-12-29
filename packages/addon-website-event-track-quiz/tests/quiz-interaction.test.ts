import { describe, expect, test } from 'bun:test';
import { applyQuizSubmitResult, parseQuizTrackData, quizAlertMessage } from '../index';

// Odoo 20 source: odoo-old/addons/website_event_track_quiz/static/src/
// interactions/quiz.js (pinned 67611077d3ee). The reference addon has no
// tests; the cases transcribe the pure parts of the interaction.

describe('quizAlertMessage', () => {
  test('maps the error codes as alertShow does', () => {
    // alertShow :77-82.
    expect(quizAlertMessage('quiz_incomplete')).toBe('All questions must be answered!');
    expect(quizAlertMessage('quiz_done')).toBe(
      'This quiz is already done. Retaking it is not possible.',
    );
  });

  test('the server code track_quiz_done falls to the generic message', () => {
    // The controller sends track_quiz_done while :80 checks quiz_done.
    expect(quizAlertMessage('track_quiz_done')).toBe('There was an error validating this quiz.');
    expect(quizAlertMessage(undefined)).toBe('There was an error validating this quiz.');
  });
});

describe('parseQuizTrackData', () => {
  test('parses ids and keeps the dataset strings', () => {
    // setup :41-50.
    expect(
      parseQuizTrackData({
        id: '7',
        name: 'Track',
        eventId: '3',
        completed: '0',
        isEventUser: '1',
      }),
    ).toEqual({
      id: 7,
      name: 'Track',
      eventId: 3,
      completed: '0',
      isMember: false,
      progressBar: false,
      isEventUser: '1',
      repeatable: false,
    });
  });

  test('missing attributes use the defaults', () => {
    expect(parseQuizTrackData({})).toEqual({
      id: 0,
      name: '',
      eventId: '',
      completed: false,
      isMember: false,
      progressBar: false,
      isEventUser: false,
      repeatable: false,
    });
  });
});

describe('applyQuizSubmitResult', () => {
  test('an error leaves the state untouched', () => {
    // onSubmitQuizClick :175-176.
    const track = { completed: false };
    const quiz = { questionsCount: 2 };
    expect(applyQuizSubmitResult(track, quiz, { error: 'quiz_incomplete' })).toEqual({
      track,
      quiz,
      error: 'quiz_incomplete',
    });
  });

  test('a result is merged and marks the track completed', () => {
    // :178-182.
    const values = applyQuizSubmitResult(
      { completed: false },
      { questionsCount: 2 },
      { quiz_completed: true, quiz_points: 4, answers: {} },
    );
    expect(values.track).toEqual({ completed: true });
    expect(values.quiz).toEqual({
      questionsCount: 2,
      quiz_completed: true,
      quiz_points: 4,
      answers: {},
      quizPointsGained: 4,
    });
    expect(values.error).toBeNull();
  });

  test('an unfinished result keeps the track completion', () => {
    const values = applyQuizSubmitResult({ completed: false }, {}, { quiz_points: 0 });
    expect(values.track).toEqual({ completed: false });
    expect(values.quiz.quizPointsGained).toBe(0);
  });
});
