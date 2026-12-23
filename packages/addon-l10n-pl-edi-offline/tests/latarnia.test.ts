import { describe, expect, test } from 'bun:test';

import {
  latestLatarniaMessages,
  reconcileLatarnia,
  type LatarniaMessage,
  type OfflineMoveDeadline,
} from '@odoo/addon-l10n-pl-edi-offline';

// account_move.py:98-156, :420-427; ksef_latarnia_service.py:34-44.

const NOW = new Date('2026-03-20T12:00:00Z');

function announce(overrides: Partial<LatarniaMessage>): LatarniaMessage {
  return { version: 1, ...overrides };
}

function move(overrides: Partial<OfflineMoveDeadline> = {}): OfflineMoveDeadline {
  return {
    id: 'm1',
    preparedAt: new Date('2026-03-10T12:00:00Z'),
    deadline: '2026-04-10',
    ...overrides,
  };
}

describe('latest announcements (account_move.py:132-137)', () => {
  test('keeps the highest version per (eventId, type)', () => {
    const latest = latestLatarniaMessages([
      announce({ eventId: 1, type: 'FAILURE_END', version: 1, end: '2026-03-01T00:00:00+00:00' }),
      announce({ eventId: 1, type: 'FAILURE_END', version: 2, end: '2026-03-02T00:00:00+00:00' }),
      announce({ eventId: 1, type: 'FAILURE_START', version: 1, end: '2026-03-03T00:00:00+00:00' }),
      announce({ eventId: 2, type: 'FAILURE_END', version: 0, end: '2026-03-04T00:00:00+00:00' }),
    ]);
    expect(latest.map((message) => [message.eventId, message.end])).toEqual([
      [1, '2026-03-02T00:00:00+00:00'],
      [1, '2026-03-03T00:00:00+00:00'],
      [2, '2026-03-04T00:00:00+00:00'],
    ]);
  });

  test('an equal version keeps the later entry', () => {
    const latest = latestLatarniaMessages([
      announce({ eventId: 1, type: 'FAILURE_END', version: 1, end: '2026-03-01T00:00:00+00:00' }),
      announce({ eventId: 1, type: 'FAILURE_END', version: 1, end: '2026-03-05T00:00:00+00:00' }),
    ]);
    expect(latest).toHaveLength(1);
    expect(latest[0].end).toBe('2026-03-05T00:00:00+00:00');
  });
});

describe('deadline reconciliation (account_move.py:104-156)', () => {
  test('a failure end extends the deadline by seven working days', () => {
    const result = reconcileLatarnia({
      moves: [move({ deadline: '2026-03-23' })],
      statusData: { status: 'AVAILABLE' },
      messages: [
        announce({
          eventId: 1002,
          category: 'FAILURE',
          type: 'FAILURE_END',
          start: '2026-03-17T00:00:00+00:00',
          end: '2026-03-19T00:00:00+00:00',
        }),
      ],
      now: NOW,
    });
    expect(result.deadlineUpdates).toEqual([
      {
        moveId: 'm1',
        deadline: '2026-03-30',
        eventId: 1002,
        body: 'The KSeF submission deadline was adjusted to 2026-03-30 based on availability announcement 1002.',
      },
    ]);
  });

  // test_l10n_pl_offline_mode.py:288-316.
  test('the latest ended announcement wins and both extensions are kept', () => {
    const result = reconcileLatarnia({
      moves: [move({ deadline: '2026-03-23' })],
      statusData: { status: 'AVAILABLE' },
      messages: [
        announce({
          eventId: 1002,
          category: 'FAILURE',
          type: 'FAILURE_END',
          start: '2026-03-17T00:00:00+00:00',
          end: '2026-03-19T00:00:00+00:00',
        }),
        announce({
          eventId: 1001,
          category: 'FAILURE',
          type: 'FAILURE_END',
          start: '2026-03-11T00:00:00+00:00',
          end: '2026-03-16T00:00:00+00:00',
        }),
      ],
      now: NOW,
    });
    expect(result.deadlineUpdates.map((update) => update.deadline)).toEqual([
      '2026-03-25',
      '2026-03-30',
    ]);
  });

  test('a total failure end also extends by seven working days', () => {
    const result = reconcileLatarnia({
      moves: [move({ deadline: '2026-03-19' })],
      statusData: { status: 'AVAILABLE' },
      messages: [
        announce({
          eventId: 1003,
          category: 'TOTAL_FAILURE',
          type: 'FAILURE_END',
          start: '2026-03-16T00:00:00+00:00',
          end: '2026-03-18T00:00:00+00:00',
        }),
      ],
      now: NOW,
    });
    expect(result.deadlineUpdates.map((update) => update.deadline)).toEqual(['2026-03-27']);
  });

  // test_l10n_pl_offline_mode.py:339-355.
  test('the deadline counts from the Warsaw date of the announcement end', () => {
    const result = reconcileLatarnia({
      moves: [move({ preparedAt: new Date('2026-03-09T09:00:00Z'), deadline: '2026-03-10' })],
      statusData: { status: 'AVAILABLE' },
      messages: [
        announce({
          eventId: 1004,
          category: 'FAILURE',
          type: 'FAILURE_END',
          start: '2026-03-09T10:00:00+00:00',
          end: '2026-03-10T23:30:00+00:00', // 00:30 on 11 March in Warsaw
        }),
      ],
      now: NOW,
    });
    expect(result.deadlineUpdates.map((update) => update.deadline)).toEqual(['2026-03-20']);
  });

  // test_l10n_pl_offline_mode.py:356-373.
  test('an announcement after the submission period changes nothing', () => {
    const result = reconcileLatarnia({
      moves: [move({ preparedAt: new Date('2026-03-15T12:00:00Z'), deadline: '2026-03-18' })],
      statusData: { status: 'AVAILABLE' },
      messages: [
        announce({
          eventId: 1001,
          category: 'FAILURE',
          type: 'FAILURE_END',
          start: '2026-03-19T00:00:00+00:00',
          end: '2026-03-20T00:00:00+00:00',
        }),
      ],
      now: NOW,
    });
    expect(result.deadlineUpdates).toEqual([]);
  });

  test('a failure start does not extend the deadline', () => {
    const result = reconcileLatarnia({
      moves: [move()],
      statusData: { status: 'AVAILABLE' },
      messages: [
        announce({
          eventId: 1001,
          category: 'FAILURE',
          type: 'FAILURE_START',
          start: '2026-03-17T00:00:00+00:00',
          end: '2026-03-19T00:00:00+00:00',
        }),
      ],
      now: NOW,
    });
    expect(result.deadlineUpdates).toEqual([]);
  });

  test('an announcement that has not ended yet is skipped', () => {
    const result = reconcileLatarnia({
      moves: [move()],
      statusData: { status: 'AVAILABLE' },
      messages: [
        announce({
          eventId: 1001,
          category: 'FAILURE',
          type: 'FAILURE_END',
          start: '2026-03-17T00:00:00+00:00',
          end: '2026-03-21T00:00:00+00:00',
        }),
      ],
      now: NOW,
    });
    expect(result.deadlineUpdates).toEqual([]);
  });

  test('maintenance matches a preparation inside the event, not the deadline', () => {
    const result = reconcileLatarnia({
      moves: [
        move({
          id: 'inside',
          preparedAt: new Date('2026-03-18T12:00:00Z'),
          deadline: '2026-03-19',
        }),
        move({
          id: 'before',
          preparedAt: new Date('2026-03-10T12:00:00Z'),
          deadline: '2026-03-19',
        }),
      ],
      statusData: { status: 'AVAILABLE' },
      messages: [
        announce({
          eventId: 1000,
          category: 'MAINTENANCE',
          type: 'MAINTENANCE_ANNOUNCEMENT',
          start: '2026-03-17T00:00:00+00:00',
          end: '2026-03-19T00:00:00+00:00',
        }),
      ],
      now: NOW,
    });
    expect(result.deadlineUpdates.map((update) => update.moveId)).toEqual(['inside']);
    expect(result.deadlineUpdates[0].deadline).toBe('2026-03-20');
  });

  // test_l10n_pl_offline_mode.py:268-287.
  test('an active maintenance extends from its future end', () => {
    const active: LatarniaMessage = announce({
      eventId: 1000,
      category: 'MAINTENANCE',
      type: 'MAINTENANCE_ANNOUNCEMENT',
      start: '2026-03-20T11:00:00+00:00',
      end: '2026-03-20T14:00:00+00:00',
    });
    const result = reconcileLatarnia({
      moves: [move({ preparedAt: new Date('2026-03-20T11:30:00Z'), deadline: '2026-03-21' })],
      statusData: { status: 'MAINTENANCE', messages: [active] },
      messages: [],
      now: NOW,
    });
    expect(result.status).toBe('MAINTENANCE');
    expect(result.activeMessage).toBe(active);
    expect(result.deadlineUpdates.map((update) => update.deadline)).toEqual(['2026-03-23']);
  });

  test('the active announcement is the first of the current category', () => {
    const failure = announce({ category: 'FAILURE', type: 'FAILURE_START' });
    const maintenance = announce({ category: 'MAINTENANCE', type: 'MAINTENANCE_ANNOUNCEMENT' });
    const result = reconcileLatarnia({
      moves: [],
      statusData: { status: 'MAINTENANCE', messages: [failure, maintenance] },
      messages: [],
      now: NOW,
    });
    expect(result.activeMessage).toBe(maintenance);
  });
});
