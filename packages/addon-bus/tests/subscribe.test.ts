import { describe, expect, test } from 'bun:test';

import {
  buildBusChannelList,
  channelKey,
  channelWithDb,
  prepareSubscribeData,
  shouldResetLastId,
} from '../index';

// Odoo 20 source: odoo-old/addons/bus/models/ir_websocket.py:21-35, 45-83,
// 85-103 (pinned 67611077d3ee) and the Odoo tests
// test_ir_websocket.py::test_only_allow_string_channels_from_frontend and
// ::test_build_bus_channel_list.

const session = {
  groupIds: [11, 12],
  partnerId: 70,
  sessionUid: 7,
  userId: 7,
};

describe('buildBusChannelList (ir_websocket.py:21-35)', () => {
  test('client channels, broadcast, groups, partner and user', () => {
    const channels = buildBusChannelList(['test_channel'], session).map((channel) =>
      channelWithDb('db', channel),
    );
    const keys = new Set(channels.map(channelKey));
    for (const expected of [
      ['db', 'test_channel'],
      ['db', 'broadcast'],
      ['db', 'res.groups', 11],
      ['db', 'res.groups', 12],
      ['db', 'res.partner', 70],
      ['db', 'res.users', 7],
    ]) {
      expect(keys.has(channelKey(expected))).toBe(true);
    }
  });

  test('without a session user there is no partner or user channel', () => {
    const channels = buildBusChannelList([], { ...session, sessionUid: null });
    expect(channels).toEqual([
      'broadcast',
      { id: 11, model: 'res.groups' },
      { id: 12, model: 'res.groups' },
    ]);
  });
});

describe('prepareSubscribeData (ir_websocket.py:45-83)', () => {
  test('only string channels are allowed', () => {
    // test_ir_websocket.py::test_only_allow_string_channels_from_frontend.
    expect(() =>
      prepareSubscribeData({
        busLastId: 10,
        channels: [['odoo', 'discuss.channel', 5]],
        dbname: 'db',
        last: 10,
        session,
      }),
    ).toThrow('bus.Bus only string channels are allowed.');
  });

  test('a missing or invalid last id falls back to the bus last id', () => {
    for (const last of [null, undefined, true, 1.5, '3']) {
      expect(
        prepareSubscribeData({ busLastId: 10, channels: [], dbname: 'db', last, session }).last,
      ).toBe(10);
    }
  });

  test('a last id above the bus last id is clamped, a lower one is kept', () => {
    expect(
      prepareSubscribeData({ busLastId: 10, channels: [], dbname: 'db', last: 42, session }).last,
    ).toBe(10);
    expect(
      prepareSubscribeData({ busLastId: 10, channels: [], dbname: 'db', last: 3, session }).last,
    ).toBe(3);
  });

  test('channels are normalized and deduplicated in order', () => {
    const data = prepareSubscribeData({
      busLastId: 10,
      channels: ['a', 'a'],
      dbname: 'db',
      last: 0,
      session: { ...session, groupIds: [] },
    });
    expect(data.channels).toEqual([
      ['db', 'a'],
      ['db', 'broadcast'],
      ['db', 'res.partner', 70],
      ['db', 'res.users', 7],
    ]);
  });

  test('the reset decision compares the requested and prepared ids', () => {
    // ir_websocket.py:98-103: reset when last was changed by the preparation.
    expect(shouldResetLastId(10, 10)).toBe(false);
    expect(shouldResetLastId(42, 10)).toBe(true);
    expect(shouldResetLastId(null, 10)).toBe(true);
  });
});
