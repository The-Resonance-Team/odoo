import { describe, expect, test } from 'bun:test';

import {
  collapseChannelsByLastId,
  groupNotificationsByChannel,
  sortNotificationsById,
} from '../index';

// Odoo 20 source: odoo-old/addons/bus/tools/notifications.py:24-33, 52-56 and
// odoo-old/addons/bus/models/bus.py:172-180 (pinned 67611077d3ee). The SQL
// query itself is not ported; the tests exercise the pure planning around it.

describe('collapseChannelsByLastId (notifications.py:24-33)', () => {
  test('a channel seen under several ids keeps the minimum', () => {
    const ranges = collapseChannelsByLastId([
      [
        5,
        [
          ['db', 'a'],
          ['db', 'b'],
        ],
      ],
      [3, [['db', 'a']]],
    ]);
    expect(ranges).toEqual([
      { channel: ['db', 'a'], lastFetchedId: 3 },
      { channel: ['db', 'b'], lastFetchedId: 5 },
    ]);
  });

  test('nothing to fetch, nothing planned', () => {
    expect(collapseChannelsByLastId([])).toEqual([]);
  });
});

describe('groupNotificationsByChannel (notifications.py:52-56)', () => {
  test('rows are grouped by channel in id order', () => {
    const groups = groupNotificationsByChannel([
      { channel: '["db","a"]', id: 2, message: '{"type":"x","payload":1}' },
      { channel: '["db","b"]', id: 3, message: '{"type":"y","payload":2}' },
      { channel: '["db","a"]', id: 5, message: '{"type":"x","payload":3}' },
    ]);
    expect([...groups.keys()]).toEqual(['["db","a"]', '["db","b"]']);
    expect(groups.get('["db","a"]')).toEqual({
      channel: ['db', 'a'],
      notifications: [
        { id: 2, message: { type: 'x', payload: 1 } },
        { id: 5, message: { type: 'x', payload: 3 } },
      ],
    });
    expect(groups.get('["db","b"]')?.notifications).toEqual([
      { id: 3, message: { type: 'y', payload: 2 } },
    ]);
  });
});

describe('sortNotificationsById (bus.py:177-180)', () => {
  test('the groups are flattened and sorted by id', () => {
    const flat = [
      { id: 2, message: { type: 'x' } },
      { id: 5, message: { type: 'x' } },
      { id: 3, message: { type: 'y' } },
    ];
    expect(sortNotificationsById(flat).map(({ id }) => id)).toEqual([2, 3, 5]);
  });
});
