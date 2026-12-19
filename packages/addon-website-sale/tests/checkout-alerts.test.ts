// Odoo 20 source:
// odoo-old/addons/website_sale/models/website_checkout_alert_mixin.py:16-59.
import { describe, expect, test } from 'bun:test';

import {
  addCheckoutAlert,
  CHECKOUT_ALERT_LEVEL_SEQUENCE,
  clearCheckoutAlerts,
  getCheckoutAlerts,
  getMaxCheckoutAlertLevel,
  joinCheckoutAlertMessages,
} from '../index';

import type { CheckoutAlert } from '../index';

const info: CheckoutAlert = { level: 'info', message: 'info' };
const warning: CheckoutAlert = { level: 'warning', message: 'warning' };
const danger: CheckoutAlert = { level: 'danger', message: 'danger' };

describe('addCheckoutAlert (_add_alert, website_checkout_alert_mixin.py:34-44)', () => {
  test('the severity sequence is danger, warning, info', () => {
    expect(CHECKOUT_ALERT_LEVEL_SEQUENCE).toEqual({ danger: 0, warning: 500, info: 1000 });
  });

  test('alerts are inserted by severity, not by arrival', () => {
    let alerts: CheckoutAlert[] = [];
    alerts = addCheckoutAlert(alerts, 'info', 'third');
    alerts = addCheckoutAlert(alerts, 'danger', 'first');
    alerts = addCheckoutAlert(alerts, 'warning', 'second');
    expect(alerts.map((alert) => alert.message)).toEqual(['first', 'second', 'third']);
  });

  test('bisect_right inserts a same-level alert after the existing ones', () => {
    const alerts = addCheckoutAlert(addCheckoutAlert([], 'warning', 'a'), 'warning', 'b');
    expect(alerts.map((alert) => alert.message)).toEqual(['a', 'b']);
  });

  test('extra keyword arguments are merged into the alert', () => {
    const [alert] = addCheckoutAlert([], 'danger', 'boom', { blocking: true });
    expect(alert).toEqual({ level: 'danger', message: 'boom', blocking: true });
  });

  test('the input list is not mutated', () => {
    const original: CheckoutAlert[] = [info];
    addCheckoutAlert(original, 'danger', 'new');
    expect(original).toEqual([info]);
  });

  test('a false or empty alert field starts a fresh list', () => {
    expect(addCheckoutAlert(false, 'info', 'a')).toHaveLength(1);
    expect(addCheckoutAlert(null, 'info', 'a')).toHaveLength(1);
    expect(addCheckoutAlert(undefined, 'info', 'a')).toHaveLength(1);
  });
});

describe('alert readers (website_checkout_alert_mixin.py:46-62)', () => {
  test('_get_alerts returns an empty list when the field is unset', () => {
    expect(getCheckoutAlerts(false)).toEqual([]);
    expect(getCheckoutAlerts([info])).toEqual([info]);
  });

  test('_join_alert_messages joins messages with a blank line', () => {
    expect(joinCheckoutAlertMessages([[info, danger], false, [warning]])).toBe(
      'info\n\ndanger\n\nwarning',
    );
  });

  test('_get_max_alert_level reads the first alert because they are ordered', () => {
    expect(getMaxCheckoutAlertLevel([danger, info])).toBe('danger');
    expect(getMaxCheckoutAlertLevel(false)).toBe('info');
  });

  test('_clear_alerts empties the field', () => {
    expect(clearCheckoutAlerts()).toBe(false);
  });
});
