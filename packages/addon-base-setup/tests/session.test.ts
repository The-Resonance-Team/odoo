import { describe, expect, test } from 'bun:test';

import { SHOW_EFFECT_PARAMETER, showEffectSessionInfo } from '../index';

// Source: odoo-old/addons/base_setup/models/ir_http.py
// (Odoo 20 @ 67611077d3ee), data/base_setup_data.xml.

describe('showEffectSessionInfo (ir_http.py:9-14)', () => {
  test('an internal user gets the configured flag', () => {
    expect(showEffectSessionInfo(true, true)).toEqual({ show_effect: true });
    expect(showEffectSessionInfo(true, false)).toEqual({ show_effect: false });
  });

  test('a non-internal user adds nothing to the session', () => {
    expect(showEffectSessionInfo(false, true)).toBeNull();
  });

  test('the parameter name is the one the data file seeds', () => {
    expect(SHOW_EFFECT_PARAMETER).toBe('base_setup.show_effect');
  });
});
