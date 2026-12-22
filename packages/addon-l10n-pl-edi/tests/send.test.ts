import { describe, expect, test } from 'bun:test';

import {
  PL_KSEF_EXTRA_EDI,
  checkMandatoryCompanyFields,
  isFutureDated,
  isKsefSendCandidate,
  isPlKsefApplicable,
  ksefAuthenticationError,
  ksefSendError,
  ksefStatusFetchWarning,
} from '@odoo/addon-l10n-pl-edi';

// account_move.py:64-73, account_move_send.py:15-161, res_config_settings.py:104-114.

describe('KSeF send applicability (account_move_send.py:15-39)', () => {
  test('the extra EDI declaration', () => {
    expect(PL_KSEF_EXTRA_EDI).toEqual({
      key: 'pl_ksef',
      label: 'by KSeF (e-Faktura)',
      help: 'Send the electronic invoice to the Polish National e-Invoicing System (KSeF).',
    });
  });

  test('only a Polish company with the register enabled', () => {
    expect(isPlKsefApplicable({ companyCountryCode: 'PL', register: true })).toBe(true);
    expect(isPlKsefApplicable({ companyCountryCode: 'PL', register: false })).toBe(false);
    expect(isPlKsefApplicable({ companyCountryCode: 'DE', register: true })).toBe(false);
    expect(isPlKsefApplicable({ companyCountryCode: null, register: true })).toBe(false);
  });
});

describe('_l10n_pl_edi_check_mandatory_fields (account_move.py:64-73)', () => {
  const company = { hasVat: true, countryCode: 'PL', street: 'Test Street 1', city: 'Warsaw' };

  test('a complete company has no error', () => {
    expect(checkMandatoryCompanyFields(company)).toEqual({});
  });

  test('a missing VAT is reported first', () => {
    expect(checkMandatoryCompanyFields({ ...company, hasVat: false })).toEqual({
      vat_missing: { message: 'You must have a VAT number to be able to issue e-invoices\n' },
    });
  });

  test('a missing address part is reported', () => {
    for (const missing of [{ countryCode: null }, { street: null }, { city: null }]) {
      expect(checkMandatoryCompanyFields({ ...company, ...missing })).toEqual({
        address_problem: { message: 'Please complete the address of your company\n' },
      });
    }
  });

  test('both errors are kept, VAT first', () => {
    const errors = checkMandatoryCompanyFields({
      hasVat: false,
      countryCode: null,
      street: null,
      city: null,
    });
    expect(Object.keys(errors)).toEqual(['vat_missing', 'address_problem']);
  });
});

describe('send decisions (account_move_send.py:41-161)', () => {
  test('a candidate has the box checked and no status yet', () => {
    expect(isKsefSendCandidate({ extraEdis: ['pl_ksef'], status: null })).toBe(true);
    expect(isKsefSendCandidate({ extraEdis: ['pl_ksef'], status: 'sent' })).toBe(false);
    expect(isKsefSendCandidate({ extraEdis: [], status: null })).toBe(false);
  });

  test('future-dated invoices are skipped', () => {
    expect(isFutureDated('2026-01-24', '2026-01-23')).toBe(true);
    expect(isFutureDated('2026-01-23', '2026-01-23')).toBe(false);
    expect(isFutureDated('2026-01-22', '2026-01-23')).toBe(false);
    expect(isFutureDated(null, '2026-01-23')).toBe(false);
  });

  test('the error shape', () => {
    expect(ksefSendError('KSeF API Error: 503')).toEqual({
      error_title: 'Error when sending invoices to the KSeF',
      errors: ['KSeF API Error: 503'],
    });
    expect(ksefStatusFetchWarning()).toEqual({
      error_title: 'Warning: KSeF status check failed',
      errors: [
        "The invoice was successfully sent to KSeF but the status check failed and will be retried later, 'Check Sending' to retry immediately.",
      ],
    });
  });

  test('authentication input checks (res_config_settings.py:104-114)', () => {
    const complete = { vat: 'PL1234567883', hasCertificate: true, hasPrivateKey: true };
    expect(ksefAuthenticationError(complete)).toBeNull();
    expect(ksefAuthenticationError({ ...complete, vat: null })).toEqual({
      code: 'vat',
      message: 'A polish VAT number must be set on your company.',
    });
    expect(ksefAuthenticationError({ ...complete, vat: 'DE123' })?.code).toBe('vat');
    expect(ksefAuthenticationError({ ...complete, hasCertificate: false })).toEqual({
      code: 'certificate',
      message: 'Please set up a valid KSeF Certificate, with its Private Key set',
    });
    expect(
      ksefAuthenticationError({
        ...complete,
        hasPrivateKey: false,
        certificateName: 'KSeF cert',
      }),
    ).toEqual({
      code: 'private-key',
      message: 'The selected certificate record (KSeF cert) is missing a private key.',
    });
  });
});
