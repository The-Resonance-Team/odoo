import { describe, expect, test } from 'bun:test';

import {
  branchNumberForCountry,
  contractingAuthorityCodeError,
  isValidContractingAuthorityCode,
  suggestedInvoiceEdiFormat,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/res_partner.py (Odoo 20).

describe('contracting authority code (res_partner.py:7,39-45)', () => {
  test('accepts the d.d.d shape used by Greek authorities', () => {
    expect(isValidContractingAuthorityCode('2048.8010430600.00061')).toBe(true);
    expect(isValidContractingAuthorityCode('1.2.3')).toBe(true);
  });

  test('an empty code is accepted', () => {
    expect(isValidContractingAuthorityCode('')).toBe(true);
    expect(isValidContractingAuthorityCode(null)).toBe(true);
  });

  test('rejects codes without the three dotted segments', () => {
    expect(isValidContractingAuthorityCode('20488010430600061')).toBe(false);
    expect(isValidContractingAuthorityCode('2048.8010430600')).toBe(false);
    expect(isValidContractingAuthorityCode('2048.8010430600.00061.1')).toBe(false);
    expect(isValidContractingAuthorityCode('2048.8010430600.0006A')).toBe(false);
  });

  test('the constraint error only fires for a Greek partner with a bad code', () => {
    expect(contractingAuthorityCodeError('GR', '2048.8010430600.00061')).toBeNull();
    expect(contractingAuthorityCodeError('GR', 'bad')).toBe(
      'The Greek contracting authority code format is invalid',
    );
    expect(contractingAuthorityCodeError('GR', '')).toBeNull();
    expect(contractingAuthorityCodeError('FR', 'bad')).toBeNull();
  });
});

describe('branch number (res_partner.py:31-37)', () => {
  test('Greek partners default to 0 and keep their number', () => {
    expect(branchNumberForCountry('GR', null)).toBe(0);
    expect(branchNumberForCountry('GR', 3)).toBe(3);
  });

  test('other countries clear it', () => {
    expect(branchNumberForCountry('FR', 3)).toBeNull();
  });
});

describe('suggested invoice EDI format (res_partner.py:52-53)', () => {
  test('ubl_gr when the authority code or name is set', () => {
    expect(suggestedInvoiceEdiFormat({ contractingAuthorityCode: '1.2.3' })).toBe('ubl_gr');
    expect(suggestedInvoiceEdiFormat({ contractingAuthorityName: 'Ministry' })).toBe('ubl_gr');
  });

  test('undefined leaves the decision to the base implementation', () => {
    expect(suggestedInvoiceEdiFormat({})).toBeUndefined();
  });
});
