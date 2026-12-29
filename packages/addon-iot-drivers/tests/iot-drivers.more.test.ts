import { describe, expect, test } from 'bun:test';

import {
  addListenerSession,
  decideAddDevice,
  planDeviceChanged,
  planInterfaceUpdate,
  popExpiredEvents,
  pruneExpiredSessions,
  selectSupportedDriver,
  sortDriversByPriority,
  unsupportedDeviceRecord,
} from '../index';
describe('interface update decisions', () => {
  test('selects highest-priority supported driver', () => {
    const drivers = sortDriversByPriority([
      { name: 'low', priority: 0, supported: () => true },
      { name: 'high', priority: 10, supported: (d: any) => d.ok === true },
    ]);
    expect(selectSupportedDriver(drivers, { ok: true })?.name).toBe('high');
    expect(selectSupportedDriver(drivers, { ok: false })?.name).toBe('low');
  });

  test('plans added/removed/unsupported retry sets', () => {
    const plan = planInterfaceUpdate(new Set(['a', 'b', 'c']), new Set(['a', 'd']), { b: {} });
    expect(plan.added).toEqual(['b', 'c']);
    expect(plan.removed).toEqual(['d']);
    expect(plan.unsupportedRetry).toEqual(['b']);
    expect(plan.nextDetected).toEqual(['a', 'b', 'c']);
  });

  test('decideAddDevice handles known/supported/unsupported', () => {
    expect(
      decideAddDevice(
        'x',
        {},
        {
          known: true,
          unsupportedKnown: false,
          allowUnsupported: true,
          interfaceName: 'USBInterface',
          drivers: [],
        },
      ),
    ).toEqual({ kind: 'already-known' });
    expect(
      decideAddDevice(
        'x',
        {},
        {
          known: false,
          unsupportedKnown: true,
          allowUnsupported: true,
          interfaceName: 'USBInterface',
          drivers: [{ name: 'd', priority: 1, supported: () => true }],
        },
      ),
    ).toEqual({ kind: 'supported', driverName: 'd', removeUnsupported: true });
    expect(
      decideAddDevice(
        'x',
        {},
        {
          known: false,
          unsupportedKnown: false,
          allowUnsupported: true,
          interfaceName: 'SerialInterface',
          drivers: [],
        },
      ),
    ).toEqual({ kind: 'unsupported', record: unsupportedDeviceRecord('x', 'SerialInterface') });
  });

  test('unsupported device record uses direct for usb and serial for serial', () => {
    expect(unsupportedDeviceRecord('u', 'USBInterface')).toMatchObject({
      connection: 'direct',
      type: 'unsupported',
    });
    expect(unsupportedDeviceRecord('s', 'SerialInterface')).toMatchObject({ connection: 'serial' });
  });
});

describe('event manager decisions', () => {
  test('prunes expired sessions and replaces existing session', () => {
    const sessions = {
      old: { session_id: 'old', devices: ['a'], result: {}, time_request: 0 },
      keep: { session_id: 'keep', devices: ['b'], result: {}, time_request: 90 },
    };
    expect(Object.keys(pruneExpiredSessions(sessions, 100, 70))).toEqual(['keep']);

    const added = addListenerSession(sessions, { session_id: 'keep', devices: ['c'] }, 100, 70);
    expect(added.replacedSessionId).toBe('keep');
    expect(added.session.devices).toEqual(['c']);
    expect(Object.keys(added.sessions).sort()).toEqual(['keep']);
  });

  test('planDeviceChanged matches by identifier or type and rewrites type subscriptions', () => {
    const plan = planDeviceChanged(
      {
        s1: { session_id: 's1', devices: ['printer'], result: {}, time_request: 1 },
        s2: { session_id: 's2', devices: ['dev-1'], result: {}, time_request: 1 },
        s3: { session_id: 's3', devices: ['other'], result: {}, time_request: 1 },
      },
      {
        device: { device_identifier: 'dev-1', device_type: 'printer', data: { value: 1 } },
        providedData: { status: 'ok' },
        now: 123,
        iotBoxIdentifier: 'iot-1',
      },
    );
    expect([...plan.matchedSessions].sort()).toEqual(['s1', 's2']);
    expect(plan.sessionResults.s1.device_identifier).toBe('printer');
    expect(plan.sessionResults.s2.device_identifier).toBe('dev-1');
    expect(plan.controllerPayload.iot_box_identifier).toBe('iot-1');
  });

  test('popExpiredEvents removes leading stale events', () => {
    const res = popExpiredEvents([{ time: 1 }, { time: 6 }, { time: 7 }], 5);
    expect(res.removedCount).toBe(1);
    expect(res.kept).toEqual([{ time: 6 }, { time: 7 }]);
  });
});
