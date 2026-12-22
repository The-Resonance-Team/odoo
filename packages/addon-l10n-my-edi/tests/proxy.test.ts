import { describe, expect, test } from 'bun:test';

import {
  contactProxyError,
  isBranch,
  proxyIdentification,
  proxyUserForMode,
  proxyUserRegistrationError,
  proxyUrls,
  selectProxyUser,
  showSoleProprietor,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/account_edi_proxy_user.py,
// res_company.py and res_config_settings.py (Odoo 20 @ 67611077d3ee).

describe('proxy URLs (account_edi_proxy_user.py:29-38)', () => {
  test('demo is disabled and the test URL can be configured', () => {
    expect(proxyUrls()).toEqual({
      demo: false,
      prod: 'https://l10n-my-edi.api.odoo.com',
      test: 'https://l10n-my-edi.test.odoo.com',
    });
    expect(proxyUrls('https://local.test').test).toBe('https://local.test');
  });
});

describe('proxy identification (account_edi_proxy_user.py:40-64)', () => {
  test('the TIN (VAT) is mandatory', () => {
    expect(proxyIdentification({ companyName: 'Company', isSoleProprietor: false })).toEqual({
      error:
        'Please fill the TIN of company "Company" before enabling the integration with MyInvois.',
    });
  });

  test('a sole proprietor registers with TIN:BRN', () => {
    expect(
      proxyIdentification({
        companyName: 'Company',
        vat: 'C2584563200',
        isSoleProprietor: true,
        identificationType: 'BRN',
        identificationNumber: '202001234567',
      }),
    ).toEqual({ identification: 'C2584563200:202001234567' });
  });

  test('a sole proprietor needs a BRN', () => {
    expect(
      proxyIdentification({
        companyName: 'Company',
        vat: 'C2584563200',
        isSoleProprietor: true,
        identificationType: 'NRIC',
        identificationNumber: '123',
      }),
    ).toEqual({
      error:
        'Please fill the Business Registration Number of company "Company" before enabling the integration with MyInvois.',
    });
  });

  test('other companies register with the TIN only', () => {
    expect(
      proxyIdentification({ companyName: 'Company', vat: 'C2584563200', isSoleProprietor: false }),
    ).toEqual({
      identification: 'C2584563200',
    });
  });
});

describe('branch detection (res_company.py:48-72)', () => {
  const parent = {
    fiscalCountryCode: 'MY',
    vat: 'C2584563200',
    identificationNumber: '202001234567',
  };

  test('same country, VAT and identification number as the parent', () => {
    expect(
      isBranch({
        companyFiscalCountryCode: 'MY',
        vat: 'C2584563200',
        identificationNumber: '202001234567',
        parent,
      }),
    ).toBe(true);
    expect(
      isBranch({
        companyFiscalCountryCode: 'MY',
        vat: 'C9999999999',
        identificationNumber: '202001234567',
        parent,
      }),
    ).toBe(false);
    expect(
      isBranch({
        companyFiscalCountryCode: 'US',
        vat: 'C2584563200',
        identificationNumber: '202001234567',
        parent,
      }),
    ).toBe(false);
    expect(
      isBranch({
        companyFiscalCountryCode: 'MY',
        vat: 'C1',
        identificationNumber: '1',
        parent: null,
      }),
    ).toBe(false);
  });

  test('a branch inherits the parent proxy user, others select by mode', () => {
    const users = [
      { proxyType: 'l10n_my_edi', ediMode: 'test', id: 1 },
      { proxyType: 'l10n_my_edi', ediMode: 'prod', id: 2 },
      { proxyType: 'other', ediMode: 'test', id: 3 },
    ];
    const parentProxy = users[2];
    expect(
      selectProxyUser({
        isBranch: true,
        parentProxyUser: parentProxy,
        proxyUsers: users,
        mode: 'test',
      }),
    ).toBe(parentProxy);
    expect(selectProxyUser({ isBranch: false, proxyUsers: users, mode: 'prod' })?.id).toBe(2);
    expect(selectProxyUser({ isBranch: false, proxyUsers: users, mode: 'demo' })).toBeNull();
    expect(proxyUserForMode(users, 'test')?.id).toBe(1);
  });
});

describe('settings decisions (res_config_settings.py:48-66, res_company.py:95-103)', () => {
  test('the sole-proprietor field shows for IG VAT with a BRN', () => {
    expect(showSoleProprietor({ vat: 'IG123', identificationType: 'BRN' })).toBe(true);
    expect(showSoleProprietor({ vat: 'C123', identificationType: 'BRN' })).toBe(false);
    expect(showSoleProprietor({ vat: 'IG123', identificationType: 'NRIC' })).toBe(false);
  });

  test('branches cannot register', () => {
    expect(proxyUserRegistrationError(true)).toBe(
      'This company is a branch. E-invoicing registration is managed by the parent company.',
    );
    expect(proxyUserRegistrationError(false)).toBeNull();
  });
});

describe('proxy contact errors (account_edi_proxy_user.py:66-81)', () => {
  test('rate limits are reported separately', () => {
    expect(contactProxyError('proxy_rate_limit_exceeded')).toContain('maximum number of requests');
    expect(contactProxyError('other')).toContain('temporarily unreachable');
  });
});
