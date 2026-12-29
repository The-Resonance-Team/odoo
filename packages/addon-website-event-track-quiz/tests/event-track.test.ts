import { describe, expect, test } from 'bun:test';
import {
  EVENT_TRACK_QUIZ_FIELDS,
  EVENT_TRACK_VISITOR_DEFAULTS,
  EVENT_TRACK_VISITOR_FIELDS,
  addQuizAction,
  buildQuizVisitorDomain,
  computeQuizData,
  computeQuizId,
  computeQuizQuestionsCount,
  viewQuizAction,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_event_track_quiz/models/event_track.py
// and event_track_visitor.py (pinned 67611077d3ee). The reference addon has no
// tests; the cases transcribe the computes, the domain branches and the action
// dictionaries.

describe('computeQuizId', () => {
  test('takes the first quiz or null', () => {
    // _compute_quiz_id :16-19.
    expect(computeQuizId([4n, 5n])).toBe(4n);
    expect(computeQuizId([])).toBeNull();
  });
});

describe('computeQuizQuestionsCount', () => {
  test('counts the questions of the quiz', () => {
    // _compute_quiz_questions_count :21-24.
    expect(computeQuizQuestionsCount([1n, 2n, 3n])).toBe(3);
    expect(computeQuizQuestionsCount([])).toBe(0);
  });
});

describe('buildQuizVisitorDomain', () => {
  test('a public user without visitor skips the search', () => {
    // _compute_quiz_data :35-39.
    expect(
      buildQuizVisitorDomain({ isPublicUser: true, currentVisitorId: null, partnerId: null }),
    ).toBeNull();
  });

  test('a public user searches the current visitor', () => {
    // :41-42.
    expect(
      buildQuizVisitorDomain({ isPublicUser: true, currentVisitorId: 9n, partnerId: 3n }),
    ).toEqual([['visitor_id', '=', 9n]]);
  });

  test('a user with a visitor matches the partner or the visitor', () => {
    // :43-48.
    expect(
      buildQuizVisitorDomain({ isPublicUser: false, currentVisitorId: 9n, partnerId: 3n }),
    ).toEqual(['|', ['partner_id', '=', 3n], ['visitor_id', '=', 9n]]);
  });

  test('a user without a visitor searches the partner', () => {
    // :49-50.
    expect(
      buildQuizVisitorDomain({ isPublicUser: false, currentVisitorId: null, partnerId: 3n }),
    ).toEqual([['partner_id', '=', 3n]]);
  });
});

describe('computeQuizData', () => {
  test('the visitor row fills a track with a quiz', () => {
    // :59-68.
    const values = computeQuizData(
      [{ id: 1n, hasQuiz: true }],
      [{ trackId: 1n, quizCompleted: true, quizPoints: 5 }],
    );
    expect(values.get(1n)).toEqual({ isQuizCompleted: true, quizPoints: 5 });
  });

  test('a track without a quiz is false/0 even with a row', () => {
    // :31-33.
    const values = computeQuizData(
      [{ id: 1n, hasQuiz: false }],
      [{ trackId: 1n, quizCompleted: true, quizPoints: 5 }],
    );
    expect(values.get(1n)).toEqual({ isQuizCompleted: false, quizPoints: 0 });
  });

  test('a track with a quiz but no row is false/0', () => {
    // :69-71.
    expect(computeQuizData([{ id: 1n, hasQuiz: true }], []).get(1n)).toEqual({
      isQuizCompleted: false,
      quizPoints: 0,
    });
  });

  test('the last row for a track wins', () => {
    // The dict comprehension of :59-64.
    const values = computeQuizData(
      [{ id: 1n, hasQuiz: true }],
      [
        { trackId: 1n, quizCompleted: false, quizPoints: 1 },
        { trackId: 1n, quizCompleted: true, quizPoints: 2 },
      ],
    );
    expect(values.get(1n)).toEqual({ isQuizCompleted: true, quizPoints: 2 });
  });
});

describe('quiz actions', () => {
  test('add opens a new quiz locked to the track', () => {
    // action_add_quiz :73-85.
    expect(addQuizAction({ viewId: 12n, trackId: 4n })).toEqual({
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_model: 'event.quiz',
      view_id: 12n,
      context: { default_event_track_id: 4n, create: false },
    });
  });

  test('view opens the track quiz form', () => {
    // action_view_quiz :87-99.
    expect(viewQuizAction({ viewId: 12n, quizId: 8n })).toEqual({
      type: 'ir.actions.act_window',
      view_mode: 'form',
      res_model: 'event.quiz',
      res_id: 8n,
      view_id: 12n,
      context: { create: false },
    });
  });
});

describe('track quiz field metadata', () => {
  test('field lists and visitor defaults', () => {
    // event_track.py:10-14, event_track_visitor.py:10-11.
    expect(EVENT_TRACK_QUIZ_FIELDS).toContain('quiz_questions_count');
    expect(EVENT_TRACK_VISITOR_FIELDS).toEqual(['quiz_completed', 'quiz_points']);
    expect(EVENT_TRACK_VISITOR_DEFAULTS).toEqual({ quizCompleted: false, quizPoints: 0 });
  });
});
