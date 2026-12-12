import { describe, expect, test } from 'bun:test';
import {
  checkAnsweredQuestionUnlink,
  checkDefaultQuestionReusable,
  checkDefaultQuestionUnlink,
  checkQuestionTypeChange,
  computeQuestionAnswersAction,
  computeQuestionEventAction,
  computeQuestionEventCounts,
  computeQuestionIsReusable,
} from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_question.py (pinned
// 67611077d3ee). Odoo cases: odoo-old/addons/event/tests/
// test_event_internals.py (test_event_configuration_question_from_type,
// test_event_configuration_questions_from_type, test_event_question_defaults).

describe('checkDefaultQuestionReusable', () => {
  test('a default question must be reusable', () => {
    // The SQL CHECK is_default IS DISTINCT FROM TRUE OR is_reusable IS TRUE.
    expect(checkDefaultQuestionReusable({ isDefault: true, isReusable: false })).toBe(
      'A default question must be reusable.',
    );
    expect(checkDefaultQuestionReusable({ isDefault: true, isReusable: null })).toBe(
      'A default question must be reusable.',
    );
  });

  test('non-default questions and reusable defaults pass', () => {
    expect(checkDefaultQuestionReusable({ isDefault: false, isReusable: false })).toBeNull();
    expect(checkDefaultQuestionReusable({ isDefault: null, isReusable: null })).toBeNull();
    expect(checkDefaultQuestionReusable({ isDefault: true, isReusable: true })).toBeNull();
  });
});

describe('computeQuestionEventCounts', () => {
  test('counts the events linked to each question', () => {
    // test_event_question_defaults: default questions are shared by events.
    const counts = computeQuestionEventCounts([1n, 2n, 3n], [[1n, 2n], [2n, 3n], [2n]]);
    expect(counts.get(1n)).toBe(1);
    expect(counts.get(2n)).toBe(3);
    expect(counts.get(3n)).toBe(1);
  });

  test('a question with no event is zero', () => {
    expect(computeQuestionEventCounts([9n], []).get(9n)).toBe(0);
  });

  test('an event counts once per question even with a repeated id', () => {
    expect(computeQuestionEventCounts([1n], [[1n, 1n]]).get(1n)).toBe(1);
  });
});

describe('computeQuestionIsReusable', () => {
  test('default questions become reusable, others keep their value', () => {
    // test_event_configuration_question_from_type: default questions are
    // reusable.
    const values = computeQuestionIsReusable([
      { id: 1n, isDefault: true, isReusable: false },
      { id: 2n, isDefault: false, isReusable: false },
      { id: 3n, isDefault: false, isReusable: true },
    ]);
    expect(values.get(1n)).toBe(true);
    expect(values.get(2n)).toBe(false);
    expect(values.get(3n)).toBe(true);
  });
});

describe('checkQuestionTypeChange', () => {
  test('a type change is refused once answers exist', () => {
    // test_event_configuration_questions_from_type creates an answer on a
    // question that must survive.
    expect(checkQuestionTypeChange([{ questionType: 'simple_choice' }], 'text_box', 1)).toBe(
      'You cannot change the question type of a question that already has answers!',
    );
  });

  test('no change, no answers or no question_type in the write passes', () => {
    expect(checkQuestionTypeChange([{ questionType: 'simple_choice' }], null, 5)).toBeNull();
    expect(checkQuestionTypeChange([{ questionType: 'simple_choice' }], 'text_box', 0)).toBeNull();
    expect(checkQuestionTypeChange([{ questionType: 'text_box' }], 'text_box', 3)).toBeNull();
  });
});

describe('checkAnsweredQuestionUnlink', () => {
  test('an answered question cannot be deleted', () => {
    expect(checkAnsweredQuestionUnlink(1)).toBe(
      'You cannot delete a question that has already been answered by attendees. You can archive it instead.',
    );
    expect(checkAnsweredQuestionUnlink(0)).toBeNull();
  });
});

describe('checkDefaultQuestionUnlink', () => {
  test('a default question cannot be deleted', () => {
    expect(checkDefaultQuestionUnlink([1n, 2n], [2n])).toBe(
      'You cannot delete a default question.',
    );
    expect(checkDefaultQuestionUnlink([1n], [2n])).toBeNull();
    expect(checkDefaultQuestionUnlink([], [2n])).toBeNull();
  });
});

describe('computeQuestionAnswersAction', () => {
  const baseAction = { type: 'ir.actions.act_window', name: 'Attendees' };

  test('a selection question opens graph, pivot and list', () => {
    // action_view_question_answers :77-97.
    expect(
      computeQuestionAnswersAction({
        id: 4n,
        questionType: 'simple_choice',
        baseAction,
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      name: 'Attendees',
      context: { search_default_question_id: 4n },
      domain: [['event_id.question_ids', 'in', [4n]]],
      views: [
        [false, 'graph'],
        [false, 'pivot'],
        [false, 'list'],
      ],
    });
  });

  test('a text question opens the list only', () => {
    expect(computeQuestionAnswersAction({ id: 4n, questionType: 'text_box', baseAction })).toEqual({
      type: 'ir.actions.act_window',
      name: 'Attendees',
      context: { search_default_question_id: 4n },
      domain: [['event_id.question_ids', 'in', [4n]]],
      views: [[false, 'list']],
    });
  });

  test('the event filter from context is added when set', () => {
    expect(
      computeQuestionAnswersAction({
        id: 4n,
        questionType: 'name',
        searchDefaultEventId: 9n,
        baseAction: {},
      }).context,
    ).toEqual({ search_default_question_id: 4n, search_default_event_id: 9n });
  });

  test('other question types keep the action views', () => {
    expect(
      computeQuestionAnswersAction({ id: 4n, questionType: 'email', baseAction: { views: ['x'] } })
        .views,
    ).toEqual(['x']);
  });
});

describe('computeQuestionEventAction', () => {
  test('scopes the event action to the question', () => {
    // action_event_view :98-102.
    expect(computeQuestionEventAction(4n, { name: 'Events' })).toEqual({
      name: 'Events',
      domain: [['question_ids', 'in', [4n]]],
    });
  });
});
