import { describe, expect, test } from 'bun:test';

import { channelKey, channelWithDb, isDeprecatedPartnerChannel, parseChannel } from '../index';

// Odoo 20 source: odoo-old/addons/bus/models/bus.py:41-48, 102-108 and
// odoo-old/addons/bus/tools/misc.py:10-13 (pinned 67611077d3ee). The bus addon
// has no unit test for channel_with_db; the expected values come from the
// source.

describe('channelWithDb (bus.py:41-48)', () => {
  test('a string channel gets the database prefix', () => {
    expect(channelWithDb('db', 'channel')).toEqual(['db', 'channel']);
  });

  test('a record becomes (dbname, model, id)', () => {
    expect(channelWithDb('db', { id: 7, model: 'res.users' })).toEqual(['db', 'res.users', 7]);
  });

  test('a record with a subchannel appends it', () => {
    expect(channelWithDb('db', [{ id: 7, model: 'res.users' }, 'presence'])).toEqual([
      'db',
      'res.users',
      7,
      'presence',
    ]);
    expect(channelWithDb('db', [{ id: 7, model: 'res.users' }, 3])).toEqual([
      'db',
      'res.users',
      7,
      3,
    ]);
  });

  test('an already normalized channel is returned unchanged', () => {
    const channel = ['db', 'channel'] as const;
    expect(channelWithDb('db', channel)).toBe(channel);
  });
});

describe('channelKey (tools/misc.py:10-13)', () => {
  test('equal channels share a key, different ones do not', () => {
    expect(channelKey(['db', 'a'])).toBe(channelKey(['db', 'a']));
    expect(channelKey(['db', 'a'])).not.toBe(channelKey(['db', 'b']));
    expect(channelKey(['db', 1])).not.toBe(channelKey(['db', '1']));
  });

  test('parseChannel decodes the stored JSON form', () => {
    expect(parseChannel('["db","res.users",7]')).toEqual(['db', 'res.users', 7]);
  });

  test('parseChannel rejects a non-array channel', () => {
    expect(() => parseChannel('"db"')).toThrow(TypeError);
  });
});

describe('isDeprecatedPartnerChannel (bus.py:102-108)', () => {
  test('only a 3-tuple on res.partner is deprecated', () => {
    expect(isDeprecatedPartnerChannel(['db', 'res.partner', 7])).toBe(true);
    expect(isDeprecatedPartnerChannel(['db', 'res.partner', 7, 'sub'])).toBe(false);
    expect(isDeprecatedPartnerChannel(['db', 'res.users', 7])).toBe(false);
  });
});
