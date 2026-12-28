import { describe, expect, test } from 'bun:test';

import {
  addListenerSession,
  buildAccessPointSsid,
  buildBaseResponse,
  buildDevicesPayload,
  buildServerConf,
  classifyNetworkQuality,
  clearedServerConf,
  computeIotBoxDomain,
  computeIotHandlersAddonName,
  decideAddDevice,
  detectIotBoxChanges,
  executeDriverAction,
  getIdentifierString,
  getLastStableOdooVersion,
  getQrDataForWifi,
  getUpdateDay,
  isDuplicateAction,
  isProtectedRequestAuthorized,
  isUrlValid,
  parseIoTUrl,
  parseTokenLegacyOrUrl,
  planDeviceChanged,
  planInterfaceUpdate,
  planMessageHandling,
  popExpiredEvents,
  pruneExpiredSessions,
  selectSupportedDriver,
  shouldEmitDeviceChanged,
  sortDriversByPriority,
  unsupportedDeviceRecord,
} from '../index';

describe('box domain and change detection', () => {
  test('computeIotBoxDomain mirrors subject+ip rule', () => {
    expect(computeIotBoxDomain({ ip: '192.168.1.10', subject: '*odoo.com' })).toBe(
      '192-168-1-10odoo.com',
    );
    expect(computeIotBoxDomain({ ip: '10.0.0.2', subject: null })).toBe('10.0.0.2');
    expect(computeIotBoxDomain({ ip: '', subject: '' })).toBe('127.0.0.1');
  });

  test('detectIotBoxChanges reports device/domain/version changes', () => {
    const previous = {
      deviceKeys: ['a'],
      unsupportedKeys: [],
      domain: '192-168-1-10odoo.com',
      version: 'IOT24.10',
    };
    const unchanged = detectIotBoxChanges({
      previous,
      currentDevices: {
        a: {
          device_identifier: 'a',
          device_name: 'A',
          device_type: 'printer',
          device_connection: 'direct',
        },
      },
      unsupportedDevices: {},
      identity: { ip: '192.168.1.10', subject: '*odoo.com' },
      version: 'IOT24.10',
    });
    expect(unchanged.changed).toBe(false);

    const domainChanged = detectIotBoxChanges({
      previous,
      currentDevices: {
        a: {
          device_identifier: 'a',
          device_name: 'A',
          device_type: 'printer',
          device_connection: 'direct',
        },
      },
      unsupportedDevices: {},
      identity: { ip: '192.168.1.11', subject: '*odoo.com' },
      version: 'IOT24.10',
    });
    expect(domainChanged.changed).toBe(true);
    expect(domainChanged.domainChanged).toBe(true);
    expect(domainChanged.next.domain).toBe('192-168-1-11odoo.com');

    const devicesChanged = detectIotBoxChanges({
      previous,
      currentDevices: {},
      unsupportedDevices: {},
      identity: { ip: '192.168.1.10', subject: '*odoo.com' },
      version: 'IOT24.10',
    });
    expect(devicesChanged.devicesChanged).toBe(true);
    expect(devicesChanged.next.deviceKeys).toEqual([]);
  });

  test('buildDevicesPayload merges supported and unsupported devices', () => {
    const payload = buildDevicesPayload(
      {
        x: {
          device_identifier: 'usb_1',
          device_name: 'Printer',
          device_type: 'printer',
          device_connection: 'direct',
        },
      },
      { bad: { name: 'Unknown device (serial)', type: 'unsupported', connection: 'serial' } },
    );
    expect(payload).toEqual({
      usb_1: { name: 'Printer', type: 'printer', connection: 'direct' },
      bad: { name: 'Unknown device (serial)', type: 'unsupported', connection: 'serial' },
    });
  });
});

describe('driver action decisions', () => {
  test('dedupes action unique ids', () => {
    expect(isDuplicateAction(undefined, new Set(['a']))).toBe(false);
    expect(isDuplicateAction('a', new Set(['a']))).toBe(true);
    expect(isDuplicateAction('b', { a: 1 })).toBe(false);
  });

  test('returns duplicate response before execution', () => {
    const result = executeDriverAction({
      data: { action: 'print', action_unique_id: 'u1', session_id: 's1' },
      deviceType: 'printer',
      recentActionIds: new Set(['u1']),
      run: () => {
        throw new Error('must not run');
      },
    });
    expect(result.response).toEqual({ status: 'duplicate' });
    expect(result.emitDeviceChanged).toBe(false);
    expect(result.dataPatch).toEqual({ owner: 's1', session_id: 's1' });
  });

  test('printer actions return pending and do not emit device_changed', () => {
    const result = executeDriverAction({
      data: { action: 'print', action_unique_id: 'u2', session_id: 's1' },
      deviceType: 'printer',
      recentActionIds: new Set(),
      run: () => ({ printed: true }),
    });
    expect(result.response).toEqual({ status: 'success', result: 'pending', session_id: 's1' });
    expect(result.emitDeviceChanged).toBe(false);
    expect(result.recordActionId).toBe('u2');
  });

  test('non-printer actions emit device_changed with owner', () => {
    const result = executeDriverAction({
      data: { action: 'status', session_id: 's2' },
      deviceType: 'scale',
      recentActionIds: new Set(),
      run: () => ({ weight: 1.2 }),
    });
    expect(result.response).toEqual({
      status: 'success',
      result: { weight: 1.2 },
      session_id: 's2',
      owner: 's2',
    });
    expect(result.emitDeviceChanged).toBe(true);
  });

  test('errors roll back action id and return error status', () => {
    const result = executeDriverAction({
      data: { action: 'boom', action_unique_id: 'u3', session_id: 's3', receipt: 'secret' },
      deviceType: 'scanner',
      recentActionIds: new Set(),
      run: () => {
        throw new Error('broken');
      },
    });
    expect(result.response).toEqual({ status: 'error', result: 'broken', session_id: 's3' });
    expect(result.rollbackActionId).toBe('u3');
    expect(result.emitDeviceChanged).toBe(false);
  });

  test('shouldEmitDeviceChanged matches Odoo printer/payment rule', () => {
    expect(shouldEmitDeviceChanged('printer')).toBe(false);
    expect(shouldEmitDeviceChanged('payment')).toBe(false);
    expect(shouldEmitDeviceChanged('scale')).toBe(true);
  });
});
