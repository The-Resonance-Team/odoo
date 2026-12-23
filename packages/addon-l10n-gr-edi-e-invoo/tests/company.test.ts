import { describe, expect, test } from 'bun:test';

import { ediModeForCompany, planProxyUser, proxyUserDomain } from '@odoo/addon-l10n-gr-edi-e-invoo';

describe('ediModeForCompany', () => {
  test('test environment flag picks the mode', () => {
    expect(ediModeForCompany(true)).toBe('test');
    expect(ediModeForCompany(false)).toBe('prod');
  });
});

describe('proxyUserDomain', () => {
  test('company, proxy type and mode', () => {
    expect(proxyUserDomain(7, 'test')).toEqual([
      ['company_id', '=', 7],
      ['proxy_type', '=', 'l10n_gr_edi'],
      ['edi_mode', '=', 'test'],
    ]);
  });
});

describe('planProxyUser', () => {
  test('reuses an existing user', () => {
    expect(planProxyUser({ companyId: 7, testEnv: false, existing: true })).toEqual({
      ediMode: 'prod',
      domain: [
        ['company_id', '=', 7],
        ['proxy_type', '=', 'l10n_gr_edi'],
        ['edi_mode', '=', 'prod'],
      ],
      action: 'reuse',
    });
  });

  test('registers when none exists', () => {
    expect(planProxyUser({ companyId: 7, testEnv: true, existing: false }).action).toBe('register');
  });
});
