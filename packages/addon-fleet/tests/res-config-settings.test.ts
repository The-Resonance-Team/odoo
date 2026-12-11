import { describe, expect, test } from 'bun:test';
import {
  DELAY_ALERT_CONTRACT_DEFAULT,
  DELAY_ALERT_CONTRACT_PARAM,
  getDelayAlertContract,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet/models/res_config_settings.py:10 and
// ir_config_parameter.get_int (odoo-old/odoo/addons/base/models/
// ir_config_parameter.py:108-113, :132-161). Odoo has no unit test for it.

describe('getDelayAlertContract', () => {
  test('the parameter key and default are the Odoo ones', () => {
    expect(DELAY_ALERT_CONTRACT_PARAM).toBe('hr_fleet.delay_alert_contract');
    expect(DELAY_ALERT_CONTRACT_DEFAULT).toBe(30);
  });

  test('a stored integer string is read', () => {
    expect(getDelayAlertContract('45')).toBe(45);
    expect(getDelayAlertContract('0')).toBe(0);
    expect(getDelayAlertContract('-3')).toBe(-3);
  });

  test('Python int accepts surrounding whitespace and digit underscores', () => {
    expect(getDelayAlertContract(' 7 ')).toBe(7);
    expect(getDelayAlertContract('1_0')).toBe(10);
  });

  test('an unset parameter falls back to the default', () => {
    expect(getDelayAlertContract(null)).toBe(30);
    expect(getDelayAlertContract(undefined)).toBe(30);
  });

  test('an invalid parameter falls back to the default like get_int', () => {
    expect(getDelayAlertContract('abc')).toBe(30);
    expect(getDelayAlertContract('30.0')).toBe(30);
    expect(getDelayAlertContract('')).toBe(30);
    expect(getDelayAlertContract('_1')).toBe(30);
  });
});
