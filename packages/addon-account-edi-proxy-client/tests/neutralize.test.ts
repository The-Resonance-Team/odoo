import { describe, expect, test } from 'bun:test';

import {
  DEMO_NEUTRALIZED_PROXY_TYPES,
  neutralizeEdiMode,
  UNTOUCHED_NEUTRALIZED_PROXY_TYPES,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_proxy_client/data/neutralize.sql.
// Odoo's test_neutralize asserts that after neutralization no proxy user is
// both active and outside demo mode (archived or deleted counts as offline).

describe('neutralizeEdiMode (neutralize.sql)', () => {
  test('the listed proxy types switch to demo mode', () => {
    expect(DEMO_NEUTRALIZED_PROXY_TYPES).toEqual(['l10n_it_edi', 'peppol', 'nemhandel', 'pdp']);
    for (const proxyType of DEMO_NEUTRALIZED_PROXY_TYPES) {
      expect(neutralizeEdiMode(proxyType)).toBe('demo');
    }
  });

  test('the excluded proxy types are left to their own module', () => {
    expect(UNTOUCHED_NEUTRALIZED_PROXY_TYPES).toEqual(['l10n_my_edi', 'l10n_gr_edi']);
    // l10n_my_edi disables its clients, l10n_gr_edi archives its connections.
    for (const proxyType of UNTOUCHED_NEUTRALIZED_PROXY_TYPES) {
      expect(neutralizeEdiMode(proxyType)).toBeNull();
    }
  });

  test('every other proxy type switches to test mode', () => {
    expect(neutralizeEdiMode('l10n_vn_edi')).toBe('test');
    expect(neutralizeEdiMode('l10n_hu_edi')).toBe('test');
  });
});
