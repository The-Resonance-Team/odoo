import { describe, expect, it } from 'bun:test';

import {
  SPECIAL_VAT_REGIME_CODES,
  posRegimeCode,
  regimeCodeAeat,
  specialVatRegimeCodes,
} from '../index';

describe('regimeCodeAeat', () => {
  it('drops the internal suffix', () => {
    expect(regimeCodeAeat('18_iva')).toBe('18');
    expect(regimeCodeAeat('52_iva')).toBe('52');
    expect(regimeCodeAeat('01')).toBe('01');
  });

  it('keeps an empty string and returns false for an empty code', () => {
    expect(regimeCodeAeat('_iva')).toBe('');
    expect(regimeCodeAeat('')).toBe(false);
    expect(regimeCodeAeat(null)).toBe(false);
    expect(regimeCodeAeat(undefined)).toBe(false);
  });
});

describe('specialVatRegimeCodes', () => {
  it('transcribes the l10n_es base codes', () => {
    expect(SPECIAL_VAT_REGIME_CODES).toEqual({
      cash_basis: '07',
      equivalence_surcharge: '18_iva',
      reagyp: '19_iva',
      simplified: '20',
    });
    expect(specialVatRegimeCodes(false)).toEqual(SPECIAL_VAT_REGIME_CODES);
  });

  it('overrides equivalence surcharge and simplified for TicketBAI', () => {
    expect(specialVatRegimeCodes(true)).toEqual({
      cash_basis: '07',
      equivalence_surcharge: '51',
      reagyp: '19_iva',
      simplified: '52',
    });
  });

  it('returns a new object', () => {
    expect(specialVatRegimeCodes(false)).not.toBe(SPECIAL_VAT_REGIME_CODES);
  });
});

describe('posRegimeCode', () => {
  const base = {
    taxRegimeCodes: [] as (string | null | undefined)[],
    isTbaiEnabled: true,
    companySpecialRegime: null as string | null,
  };

  it('uses the first tax code in flattened order', () => {
    expect(posRegimeCode({ ...base, taxRegimeCodes: ['', null, '18_iva', '20'] })).toBe('18');
  });

  it('falls back to the company special regime code', () => {
    expect(posRegimeCode({ ...base, companySpecialRegime: 'cash_basis' })).toBe('07');
    expect(posRegimeCode({ ...base, companySpecialRegime: 'reagyp' })).toBe('19');
  });

  it('applies the TicketBAI override to the special regime code', () => {
    expect(posRegimeCode({ ...base, companySpecialRegime: 'simplified' })).toBe('52');
    expect(
      posRegimeCode({ ...base, isTbaiEnabled: false, companySpecialRegime: 'simplified' }),
    ).toBe('20');
    expect(posRegimeCode({ ...base, companySpecialRegime: 'equivalence_surcharge' })).toBe('51');
    expect(
      posRegimeCode({
        ...base,
        isTbaiEnabled: false,
        companySpecialRegime: 'equivalence_surcharge',
      }),
    ).toBe('18');
  });

  it('defaults to 01 without a special regime', () => {
    expect(posRegimeCode(base)).toBe('01');
    expect(posRegimeCode({ ...base, companySpecialRegime: 'unknown' })).toBe('01');
  });

  it('does not apply the special regime table to a tax code', () => {
    // A tax code is only stripped of its suffix; 'simplified' is not a tax code.
    expect(posRegimeCode({ ...base, taxRegimeCodes: ['52_iva'] })).toBe('52');
  });
});
