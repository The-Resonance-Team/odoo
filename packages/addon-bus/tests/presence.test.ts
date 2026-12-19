import { describe, expect, test } from 'bun:test';

import {
  AWAY_TIMER,
  computePresenceGcCutoff,
  computePresenceNotification,
  computePresenceOnClose,
  computePresenceUpdate,
  PRESENCE_OUTDATED_TIMER,
  parsePresenceChannel,
} from '../index';

// Odoo 20 source: presence lives in mail in the pinned 67611077d3ee checkout
// (commit 7100c69c moved it out of bus):
// odoo-old/addons/mail/models/mail_presence.py:10-13, 81-117 and
// odoo-old/addons/mail/models/ir_websocket.py:12-17, 43-55, 92-100.
// mail ships no unit test for these computes; expected values come from the
// source.

const now = new Date('2026-01-01T00:00:00.000Z');

describe('computePresenceUpdate (mail_presence.py:81-94)', () => {
  test('no inactivity is online, with poll and presence at now', () => {
    expect(computePresenceUpdate(now)).toEqual({
      lastPoll: now,
      lastPresence: now,
      status: 'online',
    });
  });

  test('the inactivity period is subtracted from last_presence', () => {
    const values = computePresenceUpdate(now, 1500);
    expect(values.lastPresence.toISOString()).toBe('2025-12-31T23:59:58.500Z');
    expect(values.status).toBe('online');
  });

  test('the away threshold is strict: exactly AWAY_TIMER is online', () => {
    expect(computePresenceUpdate(now, AWAY_TIMER * 1000).status).toBe('online');
    expect(computePresenceUpdate(now, AWAY_TIMER * 1000 + 1).status).toBe('away');
  });
});

describe('computePresenceGcCutoff (mail_presence.py:113-117)', () => {
  test('presences older than 12 hours are collected', () => {
    const cutoff = computePresenceGcCutoff(now);
    expect((now.getTime() - cutoff.getTime()) / 1000).toBe(PRESENCE_OUTDATED_TIMER);
  });
});

describe('parsePresenceChannel (mail ir_websocket.py:12-17, 46-55)', () => {
  const token = `${'a'.repeat(64)}o0x1f`;

  test('a user channel without token', () => {
    expect(parsePresenceChannel('odoo-presence-res.users_7')).toEqual({
      kind: 'presence',
      target: 'res.users',
      recordId: 7,
      token: '',
    });
  });

  test('a guest channel with a limited-access token', () => {
    expect(parsePresenceChannel(`odoo-presence-mail.guest_42-${token}`)).toEqual({
      kind: 'presence',
      target: 'mail.guest',
      recordId: 42,
      token,
    });
  });

  test('the prefix with a bad shape is malformed', () => {
    for (const channel of [
      'odoo-presence-res.users_x',
      'odoo-presence-res.users_7-abc',
      `odoo-presence-res.users_7-${'a'.repeat(63)}o0x1f`,
      'odoo-presence-',
    ]) {
      expect(parsePresenceChannel(channel)).toEqual({ kind: 'malformed' });
    }
  });

  test('another channel is not a presence channel', () => {
    expect(parsePresenceChannel('db.channel')).toEqual({ kind: 'not-presence' });
  });
});

describe('computePresenceOnClose (mail ir_websocket.py:92-100)', () => {
  test('a non-public user and a resolved guest go offline', () => {
    expect(computePresenceOnClose({ hasGuest: true, hasUser: true, isPublicUser: false })).toEqual({
      guestStatus: 'offline',
      userStatus: 'offline',
    });
  });

  test('the public user and an unresolved guest are left alone', () => {
    expect(computePresenceOnClose({ hasGuest: false, hasUser: true, isPublicUser: true })).toEqual({
      guestStatus: null,
      userStatus: null,
    });
  });
});

describe('computePresenceNotification (mail_presence.py:96-111)', () => {
  test('im_status defaults to the presence status', () => {
    expect(computePresenceNotification('online')).toEqual({
      im_status: 'online',
      presence_status: 'online',
    });
  });

  test('a persona im_status can differ from the presence status', () => {
    expect(computePresenceNotification('away', 'online')).toEqual({
      im_status: 'online',
      presence_status: 'away',
    });
  });
});
