import { describe, expect, test } from 'bun:test';
import { computePresenceCheck } from '@odoo/addon-hr-presence';

// Odoo 20 source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned
// 67611077d3ee), _check_presence :21-66. hr_presence ships no tests; the cases
// derive from the source.

describe('presence check', () => {
  test('an employee with a configured IP is connected', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: true,
        ipList: '10.0.0.1,10.0.0.2',
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([
          [1, ['10.0.0.2']],
          [2, ['192.168.0.1']],
        ]),
        sentEmails: new Map(),
      }),
    ).toEqual({ ipConnected: [1], emailSent: [], remaining: [2] });
  });

  test('the IP list is split without trimming', () => {
    // ip_list.split(',') keeps the space of "10.0.0.1, 10.0.0.2".
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: true,
        ipList: '10.0.0.1, 10.0.0.2',
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([
          [1, ['10.0.0.2']],
          [2, [' 10.0.0.2']],
        ]),
        sentEmails: new Map(),
      }).ipConnected,
    ).toEqual([2]);
  });

  test('an empty IP list matches nothing', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1],
        controlIp: true,
        ipList: null,
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([[1, ['10.0.0.1']]]),
        sentEmails: new Map(),
      }),
    ).toEqual({ ipConnected: [], emailSent: [], remaining: [1] });
  });

  test('an employee without a logged IP is not connected', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: true,
        ipList: '10.0.0.1',
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([[2, ['10.0.0.1']]]),
        sentEmails: new Map(),
      }).ipConnected,
    ).toEqual([2]);
  });

  test('the email threshold runs on the employees left by the IP control', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2, 3],
        controlIp: true,
        ipList: '10.0.0.1',
        controlEmail: true,
        emailAmount: 2,
        employeeIps: new Map([[1, ['10.0.0.1']]]),
        sentEmails: new Map([
          [1, 10],
          [2, 2],
          [3, 1],
        ]),
      }),
    ).toEqual({ ipConnected: [1], emailSent: [2], remaining: [3] });
  });

  test('the threshold is inclusive', () => {
    // sent_emails >= threshold.
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: false,
        ipList: null,
        controlEmail: true,
        emailAmount: 3,
        employeeIps: new Map(),
        sentEmails: new Map([
          [1, 3],
          [2, 2],
        ]),
      }).emailSent,
    ).toEqual([1]);
  });

  test('both controls off leave every employee', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: false,
        ipList: '10.0.0.1',
        controlEmail: false,
        emailAmount: 0,
        employeeIps: new Map([[1, ['10.0.0.1']]]),
        sentEmails: new Map([[1, 100]]),
      }),
    ).toEqual({ ipConnected: [], emailSent: [], remaining: [1, 2] });
  });

  test('a zero email threshold marks everyone still checked', () => {
    expect(
      computePresenceCheck({
        employeeIds: [1, 2],
        controlIp: false,
        ipList: null,
        controlEmail: true,
        emailAmount: 0,
        employeeIps: new Map(),
        sentEmails: new Map(),
      }),
    ).toEqual({ ipConnected: [], emailSent: [1, 2], remaining: [] });
  });
});
