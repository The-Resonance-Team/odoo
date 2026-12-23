import { describe, expect, test } from 'bun:test';

import {
  L10N_GR_EDI_DEFAULT_IAP_ENDPOINT,
  L10N_GR_EDI_DEFAULT_IAP_TEST_ENDPOINT,
  proxyIdentification,
  proxyRequestUrl,
  proxyUrls,
} from '@odoo/addon-l10n-gr-edi-e-invoo';

describe('proxyUrls', () => {
  test('defaults', () => {
    expect(proxyUrls()).toEqual({
      prod: L10N_GR_EDI_DEFAULT_IAP_ENDPOINT,
      test: L10N_GR_EDI_DEFAULT_IAP_TEST_ENDPOINT,
      demo: false,
    });
  });

  test('override strips trailing slashes from the test URL only', () => {
    expect(proxyUrls('https://proxy.example//')).toEqual({
      prod: L10N_GR_EDI_DEFAULT_IAP_ENDPOINT,
      test: 'https://proxy.example',
      demo: false,
    });
  });

  test('empty override falls back to the default test URL', () => {
    expect(proxyUrls('').test).toBe(L10N_GR_EDI_DEFAULT_IAP_TEST_ENDPOINT);
  });
});

describe('proxyIdentification', () => {
  test('missing VAT asks to fill it', () => {
    expect(proxyIdentification({ hasVat: false, companyName: 'Greek Company' })).toEqual({
      ok: false,
      message:
        'Please fill the VAT number of company "Greek Company" before sending electronic invoices.',
      buttonText: 'Go to company',
    });
  });

  test('compacts a Greek VAT', () => {
    expect(proxyIdentification({ hasVat: true, vat: 'EL 047 747 270', companyName: 'X' })).toEqual({
      ok: true,
      identification: '047747270',
    });
  });
});

describe('proxyRequestUrl', () => {
  test('joins the route prefix and route', () => {
    expect(proxyRequestUrl('https://l10n-gr-edi.test.odoo.com', 'send_invoice')).toBe(
      'https://l10n-gr-edi.test.odoo.com/api/l10n_gr_edi/1/send_invoice',
    );
    expect(proxyRequestUrl('https://server', 'save_final_pdf')).toBe(
      'https://server/api/l10n_gr_edi/1/save_final_pdf',
    );
  });
});
