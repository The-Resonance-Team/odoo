import { describe, expect, test } from 'bun:test';

import { ChannelTopic, planBusFetch, type BusNotification } from '../index';

// Odoo 20 source: odoo-old/addons/bus/bus_dispatcher.py:118-238, 396-441,
// 477-541 (pinned 67611077d3ee) and the Odoo tests in
// test_websocket_dispatching.py. Time is monotonic seconds, injected so the
// safety window is testable without freezing the clock.

function notification(id: number): BusNotification {
  return { id, message: { payload: id, type: 'test' } };
}

function collect() {
  const received: [string, number[]][] = [];
  const forward = (subscriber: string, notifications: readonly BusNotification[]) => {
    received.push([subscriber, notifications.map(({ id }) => id)]);
  };
  return { forward, received };
}

describe('ChannelTopic history (bus_dispatcher.py:171-201)', () => {
  test('new notifications are forwarded and recorded', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 0);
    topic.websockets.add('ws');
    const { forward, received } = collect();
    topic.dispatchNotifications([notification(1), notification(2)], forward, 100);
    expect(received).toEqual([['ws', [1, 2]]]);
    expect(topic.history.map(({ id }) => id)).toEqual([1, 2]);
    expect(topic.excludedIds).toEqual(new Set([1, 2]));
  });

  test('ids inside the safety window are not forwarded twice', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 0);
    topic.websockets.add('ws');
    const { forward, received } = collect();
    topic.dispatchNotifications([notification(1), notification(2)], forward, 100);
    topic.dispatchNotifications([notification(1), notification(2)], forward, 105);
    expect(received).toEqual([['ws', [1, 2]]]);
  });

  test('last fetched id advances only past the expired history prefix', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 0);
    topic.websockets.add('ws');
    const { forward } = collect();
    topic.dispatchNotifications([notification(1), notification(2)], forward, 100);
    topic.dispatchNotifications([notification(3)], forward, 111);
    // 1 and 2 expired, so the lower bound moves to 2; 3 is still held back.
    expect(topic.lastFetchedId).toBe(2);
    expect(topic.history.map(({ id }) => id)).toEqual([3]);
  });

  test('a waiting subscriber catches up from its own last id', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 5);
    topic.websockets.add('full');
    topic.waitingRoom.set('waiting', 2);
    topic.claim();
    const { forward, received } = collect();
    topic.dispatchNotifications(
      [1, 2, 3, 4, 5, 6].map((id) => notification(id)),
      forward,
      100,
    );
    expect(received).toEqual([
      ['waiting', [3, 4, 5, 6]],
      ['full', [6]],
    ]);
  });
});

describe('ChannelTopic claim and release (bus_dispatcher.py:477-525)', () => {
  test('a successful release promotes the waiting room', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 0);
    topic.subscribe('ws', 0);
    expect(topic.state).toBe('QUEUED');
    topic.claim();
    expect(topic.waitingRoom.size).toBe(0);
    expect([...topic.waitingRoomSnapshot.keys()]).toEqual(['ws']);
    expect(topic.release()).toEqual({ dropped: false, requeued: false });
    expect(topic.websockets.has('ws')).toBe(true);
    expect(topic.state).toBe('IDLE');
  });

  test('a subscription during a claim makes it dirty and requeues on release', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 0);
    topic.subscribe('one', 0);
    topic.claim();
    topic.subscribe('two', 3);
    expect(topic.state).toBe('DIRTY');
    expect(topic.release()).toEqual({ dropped: false, requeued: true });
    expect(topic.state).toBe('QUEUED');
    expect(topic.websockets.has('one')).toBe(true);
    expect(topic.waitingRoom.get('two')).toBe(3);
  });

  test('a rollback restores the waiting room and requeues', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 0);
    topic.subscribe('ws', 1);
    topic.claim();
    expect(topic.release({ rollback: true })).toEqual({
      dropped: false,
      requeued: true,
    });
    expect(topic.waitingRoom.get('ws')).toBe(1);
    expect(topic.websockets.has('ws')).toBe(false);
  });

  test('a subscriber that left during the claim is not restored', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 0);
    topic.subscribe('ws', 1);
    topic.claim();
    topic.release({ rollback: true, topicsOf: () => undefined });
    expect(topic.waitingRoom.size).toBe(0);
    expect(topic.isEmpty()).toBe(true);
  });

  test('subscribing twice is a no-op', () => {
    const topic = new ChannelTopic<string>(['db', 'a'], 0);
    expect(topic.subscribe('ws', 0)).toBe(true);
    expect(topic.subscribe('ws', 5)).toBe(false);
    expect(topic.waitingRoom.get('ws')).toBe(0);
  });
});

describe('planBusFetch (bus_dispatcher.py:527-541)', () => {
  test('groups by lower bound and excludes ids only for full topics', () => {
    const full = new ChannelTopic<string>(['db', 'a'], 5);
    full.updateHistory([notification(3)], 100);
    const catchingUp = new ChannelTopic<string>(['db', 'b'], 5);
    catchingUp.waitingRoom.set('ws', 0);
    catchingUp.claim();
    const plan = planBusFetch([full, catchingUp]);
    expect([...plan.channelsByLastFetchedId.entries()]).toEqual([
      [5, [['db', 'a']]],
      [0, [['db', 'b']]],
    ]);
    expect(plan.excludedIds).toEqual(new Set([3]));
  });
});
