import { describe, expect, test } from 'bun:test';

import {
  addListenerSession,
  buildAccessPointSsid,
  buildBaseResponse,
  buildServerConf,
  classifyNetworkQuality,
  clearedServerConf,
  computeIotHandlersAddonName,
  decideAddDevice,
  getIdentifierString,
  getLastStableOdooVersion,
  getQrDataForWifi,
  getUpdateDay,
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
  sortDriversByPriority,
  unsupportedDeviceRecord,
} from '../index';
import { createHmac } from 'node:crypto';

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

describe('communication routing', () => {
  test('builds base response', () => {
    expect(
      buildBaseResponse({ sessionId: undefined, iotIdentifier: 'iot', deviceIdentifier: 'dev' }),
    ).toEqual({
      owner: '0',
      session_id: '0',
      iot_box_identifier: 'iot',
      device_identifier: 'dev',
    });
  });

  test('routes iot_action for unknown device', () => {
    const plan = planMessageHandling({
      messageType: 'iot_action',
      communicationType: 'ws',
      deviceIdentifier: 'missing',
      iotIdentifier: 'iot',
      knownDevice: false,
      isWindows: false,
    });
    expect(plan.kind).toBe('iot_action');
    if (plan.kind === 'iot_action' && 'response' in plan)
      expect(plan.response).toMatchObject({ status: 'disconnected' });
  });

  test('routes iot_action for known device as dispatch plan', () => {
    const plan = planMessageHandling({
      messageType: 'iot_action',
      communicationType: 'ws',
      deviceIdentifier: 'dev1',
      iotIdentifier: 'iot',
      knownDevice: true,
      isWindows: false,
      actionData: { action: 'status' },
    });
    expect(plan).toMatchObject({ kind: 'iot_action', deviceIdentifier: 'dev1' });
    if (plan.kind === 'iot_action' && 'base' in plan)
      expect(plan.base.device_identifier).toBe('dev1');
  });

  test('reset_password is forbidden over non-websocket', () => {
    const plan = planMessageHandling({
      messageType: 'reset_password',
      communicationType: 'lp',
      deviceIdentifier: 'iot',
      iotIdentifier: 'iot',
      knownDevice: true,
      isWindows: false,
    });
    expect(plan).toMatchObject({ kind: 'reset_password', forbidden: true });
  });

  test('test_connection and server actions return expected plans', () => {
    const testConn = planMessageHandling({
      messageType: 'test_connection',
      communicationType: 'ws',
      deviceIdentifier: 'iot',
      iotIdentifier: 'iot',
      knownDevice: true,
      isWindows: false,
      lanQuality: 'fast',
      wanQuality: 'slow',
    });
    expect(testConn).toMatchObject({ kind: 'test_connection', flashLeds: true });
    if (testConn.kind === 'test_connection')
      expect(testConn.response.result).toEqual({ lan_quality: 'fast', wan_quality: 'slow' });

    const restart = planMessageHandling({
      messageType: 'restart_odoo',
      communicationType: 'ws',
      deviceIdentifier: 'iot',
      iotIdentifier: 'iot',
      knownDevice: true,
      isWindows: false,
    });
    expect(restart).toMatchObject({ kind: 'restart_odoo', delaySeconds: 2 });
  });
});

describe('helpers and wifi/upgrade/route', () => {
  test('identifier and handler name normalization', () => {
    expect(getIdentifierString('ABC-12_3.x')).toBe('abc123x');
    expect(computeIotHandlersAddonName('drivers', 'SerialScaleDriver.py')).toBe(
      'odoo.addons.iot_drivers.iot_handlers.drivers.SerialScaleDriver',
    );
  });

  test('url validation and parsing', () => {
    expect(isUrlValid('https://example.com')).toBe(true);
    expect(isUrlValid('http://localhost:8069')).toBe(false);
    expect(parseIoTUrl('https://example.com/base?db=mydb&x=1&x=2')).toEqual({
      url: 'https://example.com',
      db: 'mydb',
      x: '1',
    });
    expect(() => parseIoTUrl('not a url')).toThrow('Invalid URL provided.');
  });

  test('legacy token parsing', () => {
    expect(parseTokenLegacyOrUrl('https://db.odoo.com|tok|uuid|ent')).toMatchObject({
      url: 'https://db.odoo.com',
      token: 'tok',
      db_uuid: 'uuid',
      enterprise_code: 'ent',
    });
    expect(
      parseTokenLegacyOrUrl('https://db.odoo.com?token=tok&db_uuid=uuid&enterprise_code=ent'),
    ).toMatchObject({
      url: 'https://db.odoo.com',
      token: 'tok',
      db_uuid: 'uuid',
      enterprise_code: 'ent',
    });
  });

  test('network quality classification', () => {
    expect(classifyNetworkQuality(null, 1, true)).toBe('unreachable');
    expect(classifyNetworkQuality(0, 1, true)).toBe('fast');
    expect(classifyNetworkQuality(2, 10, true)).toBe('normal');
    expect(classifyNetworkQuality(10, 100, false)).toBe('slow');
  });

  test('server conf helpers', () => {
    expect(
      buildServerConf({
        remote_server: 'u',
        token: 't',
        db_uuid: 'd',
        enterprise_code: 'e',
        db_name: 'n',
      }).db_name,
    ).toBe('n');
    expect(clearedServerConf().remote_server).toBe('');
  });

  test('wifi QR decisions', () => {
    expect(getQrDataForWifi({ isAccessPoint: true, accessPointSsid: 'IoTBox-abc' })).toBe(
      'WIFI:S:IoTBox-abc;T:nopass;;;',
    );
    expect(
      getQrDataForWifi({ isAccessPoint: false, wifiSsid: 'Office', wifiPassword: 'secret' }),
    ).toBe('WIFI:S:Office;T:WPA;P:secret;;;');
    expect(
      getQrDataForWifi({ isAccessPoint: false, wifiSsid: 'Office', wifiPassword: '' }),
    ).toBeNull();
    expect(buildAccessPointSsid('abc')).toBe('IoTBox-abc');
  });

  test('upgrade schedule decisions', () => {
    expect(getLastStableOdooVersion()).toBe('saas-19.4');
    expect(getUpdateDay('abc')).toBe(getUpdateDay('abc'));
    expect(['monday', 'tuesday', 'wednesday', 'thursday', 'friday']).toContain(
      getUpdateDay('serial-123'),
    );
  });

  test('route protect uses HMAC when both ids present, else token fallback', () => {
    const key = 'dbuuid';
    const db = 'dbuuid';
    const ent = 'entcode';
    const dbH = createHmac('sha256', key).update(db).digest('hex');
    const entH = createHmac('sha256', key).update(ent).digest('hex');
    expect(
      isProtectedRequestAuthorized({
        dbUuid: db,
        enterpriseCode: ent,
        incomingDbUuid: dbH,
        incomingEnterpriseCode: entH,
        hmacKey: key,
      }),
    ).toBe(true);
    expect(
      isProtectedRequestAuthorized({
        dbUuid: db,
        enterpriseCode: ent,
        incomingDbUuid: 'bad',
        incomingEnterpriseCode: entH,
        hmacKey: key,
      }),
    ).toBe(false);
    expect(isProtectedRequestAuthorized({ dbUuid: db, enterpriseCode: '', token: db })).toBe(true);
    expect(isProtectedRequestAuthorized({ dbUuid: db, enterpriseCode: '', token: 'nope' })).toBe(
      false,
    );
  });
});
