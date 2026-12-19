import { describe, expect, test } from 'bun:test';

import { mergeChannels, planBusWrites, SKIP_NOTIFICATION, type QueuedNotification } from '../index';

// Odoo 20 source: odoo-old/addons/bus/models/bus.py:91-146 (pinned
// 67611077d3ee) and the Odoo test test_notify.py::test_postcommit for the
// channel set ([channel 1, channel 2], first-seen order).

describe('planBusWrites (bus.py:123-137)', () => {
  test('a notification becomes a channel and message JSON row', () => {
    const plan = planBusWrites([{ channel: ['db', 'c1'], payload: { a: 1 }, type: 't' }]);
    expect(plan).toEqual({
      writes: [{ channel: '["db","c1"]', message: '{"type":"t","payload":{"a":1}}' }],
      channels: [['db', 'c1']],
    });
  });

  test('channels are collected once in first-seen order', () => {
    const notifications: QueuedNotification[] = [
      { channel: ['db', 'channel 1'], payload: {}, type: 'test 1' },
      { channel: ['db', 'channel 2'], payload: {}, type: 'test 2' },
      { channel: ['db', 'channel 1'], payload: {}, type: 'test 3' },
    ];
    const plan = planBusWrites(notifications);
    expect(plan.writes).toHaveLength(3);
    expect(plan.channels).toEqual([
      ['db', 'channel 1'],
      ['db', 'channel 2'],
    ]);
  });

  test('the prepare hook can change the payload', () => {
    const plan = planBusWrites([{ channel: ['db', 'c'], payload: 1, type: 't' }], (payload) => ({
      doubled: (payload as number) * 2,
    }));
    expect(JSON.parse(plan.writes[0].message)).toEqual({
      type: 't',
      payload: { doubled: 2 },
    });
  });

  test('a skipped notification creates no row and no channel', () => {
    // test_notify.py::test_postcommit_skipped_payload.
    const plan = planBusWrites(
      [{ channel: ['db', 'c'], payload: {}, type: 't' }],
      () => SKIP_NOTIFICATION,
    );
    expect(plan).toEqual({ writes: [], channels: [] });
  });
});

describe('mergeChannels (bus.py:143-146)', () => {
  test('new channels are appended, existing ones keep their place', () => {
    expect(
      mergeChannels(
        [
          ['db', 'a'],
          ['db', 'b'],
        ],
        [
          ['db', 'b'],
          ['db', 'c'],
        ],
      ),
    ).toEqual([
      ['db', 'a'],
      ['db', 'b'],
      ['db', 'c'],
    ]);
  });
});
