import { describe, expect, test } from 'bun:test';

import {
  NorwayIdentifierError,
  checkVatNo,
  deduceNoEnFromVat,
  isValidMva,
  isValidOrgNr,
  normalizeNorwayVatForUbl,
  normalizeOrgNr,
} from '@odoo/addon-l10n-no';

describe('checkVatNo (base res_partner.py:2144-2167)', () => {
  test('accepts a valid 9-digit organisation number', () => {
    expect(checkVatNo('974760673')).toBe(true);
    expect(checkVatNo('123456785')).toBe(true);
  });

  test('accepts a 12-character value with the MVA suffix', () => {
    expect(checkVatNo('974760673MVA')).toBe(true);
    expect(checkVatNo('974760673mva')).toBe(true);
  });

  test('does not strip the NO prefix: 14 characters fail', () => {
    expect(checkVatNo('NO974760673MVA')).toBe(false);
    expect(checkVatNo('NO974760673')).toBe(false);
  });

  test('rejects a wrong check digit, a wrong length and non-digits', () => {
    expect(checkVatNo('974760674')).toBe(false);
    expect(checkVatNo('97476067')).toBe(false);
    expect(checkVatNo('974 760 673')).toBe(false);
    expect(checkVatNo('abcdefghi')).toBe(false);
    expect(checkVatNo('')).toBe(false);
  });
});

describe('normalizeOrgNr / isValidOrgNr (stdnum.no.orgnr, NO_EN validator)', () => {
  test('compacts whitespace and returns the 9 digits', () => {
    expect(normalizeOrgNr('974 760 673')).toBe('974760673');
    expect(normalizeOrgNr(' 123456785 ')).toBe('123456785');
  });

  test('rejects a bad check digit, length or prefix', () => {
    expect(() => normalizeOrgNr('974760674')).toThrow(NorwayIdentifierError);
    expect(() => normalizeOrgNr('97476067')).toThrow(NorwayIdentifierError);
    expect(() => normalizeOrgNr('NO974760673')).toThrow(NorwayIdentifierError);
    expect(isValidOrgNr('974760673')).toBe(true);
    expect(isValidOrgNr('974760674')).toBe(false);
    expect(isValidOrgNr('974760673MVA')).toBe(false);
  });

  test('the error carries a stable code', () => {
    try {
      normalizeOrgNr('974760674');
    } catch (error) {
      expect((error as NorwayIdentifierError).code).toBe('invalid_no_en');
    }
  });
});

describe('isValidMva (stdnum.no.mva, NO-R-001)', () => {
  test('accepts the number with either prefix or suffix, or both', () => {
    expect(isValidMva('NO974760673MVA')).toBe(true);
    expect(isValidMva('974760673MVA')).toBe(true);
    expect(isValidMva('NO974760673')).toBe(true);
    expect(isValidMva('974760673')).toBe(true);
  });

  test('rejects an invalid check digit or trailing junk', () => {
    expect(isValidMva('NO974760674MVA')).toBe(false);
    expect(isValidMva('NO974760673MVAX')).toBe(false);
  });
});

describe('deduceNoEnFromVat (partner_identifiers.py:1043-1044)', () => {
  test('strips an optional NO prefix and keeps 9 characters', () => {
    expect(deduceNoEnFromVat('NO974760673MVA')).toBe('974760673');
    expect(deduceNoEnFromVat('974760673MVA')).toBe('974760673');
    expect(deduceNoEnFromVat('NO974760673')).toBe('974760673');
  });

  test('does not validate and does not strip other prefixes', () => {
    expect(deduceNoEnFromVat('SE123456789701')).toBe('SE1234567');
    expect(deduceNoEnFromVat('')).toBe('');
  });
});

describe('normalizeNorwayVatForUbl (account_edi_ubl_cii partner_identifiers.py:88-95)', () => {
  test('prefixes NO and appends MVA when missing', () => {
    expect(normalizeNorwayVatForUbl('995525828')).toBe('NO995525828MVA');
    expect(normalizeNorwayVatForUbl('179728982MVA')).toBe('NO179728982MVA');
    expect(normalizeNorwayVatForUbl('NO179728982')).toBe('NO179728982MVA');
  });

  test('leaves an already complete VAT number unchanged', () => {
    expect(normalizeNorwayVatForUbl('NO179728982MVA')).toBe('NO179728982MVA');
  });

  test('keeps Odoo case semantics: NO test ignores case, MVA test does not', () => {
    expect(normalizeNorwayVatForUbl('no179728982')).toBe('no179728982MVA');
  });
});
