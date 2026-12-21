import { describe, expect, test } from 'bun:test';

import {
  AR_ADDITIONAL_IDENTIFIERS_METADATA,
  AR_AFIP_CODES,
  AR_CUIT_AFIP_CODE,
  AR_STATE_TO_CI_AFIP_CODE,
  afipIdentification,
  arIdentifierValidation,
  cbuCheckDigit,
  cuitCheckDigit,
  formatCbu,
  formatCuit,
  formatDni,
  formattedVat,
  isIdentifierVoid,
  isValidCbu,
  isValidCuit,
  isValidDni,
  l10nArIsCompany,
  pickPreferredArIdentifier,
  sanitizeIdNumber,
  stateIdRequirementError,
  validateCbu,
  validateCuit,
  validateDni,
} from '@odoo/addon-l10n-ar';

describe('CUIT/CUIL (stdnum.ar.cuit)', () => {
  test('accepts valid CUITs of every allowed prefix family', () => {
    // Odoo test/demo data: res_partner.py and tests/common.py
    for (const value of [
      '30111111118',
      '20222222223',
      '30714295698',
      '27320732811',
      '27333333339',
      '30684679372',
      '30714101443',
      '20-05536168-2',
      '30-71429569-8',
    ]) {
      expect(validateCuit(value)).toEqual({ valid: true, value: value.replaceAll('-', '') });
      expect(isValidCuit(value)).toBe(true);
    }
  });

  test('rejects length, format, prefix and check digit in that order', () => {
    expect(validateCuit('2005536168')).toEqual({ valid: false, error: 'invalid_length' });
    expect(validateCuit('2005536168A')).toEqual({ valid: false, error: 'invalid_format' });
    expect(validateCuit('21267565393')).toEqual({ valid: false, error: 'invalid_component' });
    expect(validateCuit('20267565392')).toEqual({ valid: false, error: 'invalid_checksum' });
  });

  test('computes the check digit and formats without validating', () => {
    expect(cuitCheckDigit('2005536168')).toBe('2');
    expect(cuitCheckDigit('3071429569')).toBe('8');
    expect(formatCuit('20267565393')).toBe('20-26756539-3');
    expect(formatCuit('20-05536168-2')).toBe('20-05536168-2');
  });
});

describe('DNI (stdnum.ar.dni)', () => {
  test('accepts 7 or 8 digits with dots', () => {
    // The Odoo docstring vectors and the AR identifier test data.
    expect(validateDni('20.123.456')).toEqual({ valid: true, value: '20123456' });
    expect(validateDni('34654873')).toEqual({ valid: true, value: '34654873' });
    expect(validateDni('1234567')).toEqual({ valid: true, value: '1234567' });
    expect(isValidDni('20.123.456')).toBe(true);
  });

  test('rejects non-digits and any other length', () => {
    expect(validateDni('test')).toEqual({ valid: false, error: 'invalid_format' });
    expect(validateDni('123456')).toEqual({ valid: false, error: 'invalid_length' });
    expect(validateDni('2012345699')).toEqual({ valid: false, error: 'invalid_length' });
  });

  test('formats like the Python join, including its empty leading part', () => {
    expect(formatDni('20123456')).toBe('20.123.456');
    expect(formatDni('1234567')).toBe('1.234.567');
  });
});

describe('CBU (stdnum.ar.cbu)', () => {
  test('accepts the library vector and rejects a broken check digit', () => {
    expect(validateCbu('2850590940090418135201')).toEqual({
      valid: true,
      value: '2850590940090418135201',
    });
    expect(isValidCbu('2850590940090418135201')).toBe(true);
    expect(validateCbu('2810590940090418135201')).toEqual({
      valid: false,
      error: 'invalid_checksum',
    });
    expect(validateCbu('285059094009041813520')).toEqual({ valid: false, error: 'invalid_length' });
    expect(validateCbu('28505909400904181352A1')).toEqual({
      valid: false,
      error: 'invalid_format',
    });
  });

  test('computes the check digit and formats the two blocks', () => {
    expect(cbuCheckDigit('2850590')).toBe('9');
    expect(formatCbu('2850590940090418135201')).toBe('28505909 40090418135201');
  });
});

describe('AR identifier metadata', () => {
  test('registers the thirteen AR identifiers with their sequences', () => {
    expect(Object.keys(AR_ADDITIONAL_IDENTIFIERS_METADATA)).toHaveLength(13);
    expect(AR_ADDITIONAL_IDENTIFIERS_METADATA.AR_DNI?.sequence).toBe(20);
    expect(AR_ADDITIONAL_IDENTIFIERS_METADATA.AR_CUIL?.sequence).toBe(30);
    expect(AR_ADDITIONAL_IDENTIFIERS_METADATA.AR_SIGD?.sequence).toBe(110);
    expect(AR_ADDITIONAL_IDENTIFIERS_METADATA.AR_CI?.countries).toEqual(['AR']);
  });

  test('validates only CUIL and DNI', () => {
    expect(arIdentifierValidation('AR_CUIL', '20055361682')).toEqual({
      valid: true,
      value: '20055361682',
    });
    expect(arIdentifierValidation('AR_DNI', 'test')).toEqual({
      valid: false,
      error: 'invalid_format',
    });
    expect(arIdentifierValidation('AR_AN', 'anything')).toBeNull();
  });

  test('is_identifier_void covers the placeholder values', () => {
    for (const value of [null, '', '/', 'na', 'NA', 'N/A', 'not applicable']) {
      expect(isIdentifierVoid(value)).toBe(true);
    }
    expect(isIdentifierVoid('30111111118')).toBe(false);
  });

  test('prefers the lowest sequence, not the order identifiers were entered', () => {
    // test_l10n_ar_identifier_precedence: DNI (20) beats CUIL (30).
    expect(
      pickPreferredArIdentifier({
        PASSPORT: 'AAB4587345',
        AR_CUIL: '20348204263',
        AR_DNI: '34654873',
      }),
    ).toEqual(expect.objectContaining({ key: 'AR_DNI', value: '34654873' }));
    expect(pickPreferredArIdentifier({ PASSPORT: 'AAB4587345', AR_CUIL: '20348204263' })).toEqual(
      expect.objectContaining({ key: 'AR_CUIL', value: '20348204263' }),
    );
    expect(pickPreferredArIdentifier({})).toBeNull();
  });
});

describe('AFIP identification (res_partner.py:49-99)', () => {
  test('pairs the preferred identifier with its AFIP code', () => {
    expect(
      afipIdentification({ key: 'AR_DNI', value: '34654873', category: 'CN', countries: ['AR'] }),
    ).toEqual({ afipCode: '96', afipIdValue: '34654873' });
    expect(
      afipIdentification({
        key: 'AR_CUIL',
        value: '20348204263',
        category: 'CN',
        countries: ['AR'],
      }),
    ).toEqual({ afipCode: '86', afipIdValue: '20348204263' });
    expect(
      afipIdentification({
        key: 'PASSPORT',
        value: 'AAB4587345',
        category: 'CN',
        countries: ['AR'],
      }),
    ).toEqual({
      afipCode: '94',
      afipIdValue: 'AAB4587345',
    });
    expect(afipIdentification(null)).toEqual({ afipCode: null, afipIdValue: null });
  });

  test('a state ID takes its code from the province', () => {
    // test_l10n_ar_state_afip_code: Córdoba 3, Santa Fe 12.
    expect(afipIdentification({ key: 'AR_CI', value: '1234567' }, 'X')).toEqual({
      afipCode: '3',
      afipIdValue: '1234567',
    });
    expect(afipIdentification({ key: 'AR_CI', value: '1234567' }, 'S')).toEqual({
      afipCode: '12',
      afipIdValue: '1234567',
    });
    expect(afipIdentification({ key: 'AR_CI', value: '1234567' }, 'C').afipCode).toBeNull();
    expect(AR_STATE_TO_CI_AFIP_CODE.H).toBe('16');
  });

  test('an AR tax identifier without a code is a CUIT, other AR ones a foreign id', () => {
    expect(
      afipIdentification({ key: 'UNKNOWN', value: '1', category: 'VAT', countries: ['AR'] })
        .afipCode,
    ).toBe(AR_CUIT_AFIP_CODE);
    expect(
      afipIdentification({ key: 'UNKNOWN', value: '1', category: 'CN', countries: ['AR'] })
        .afipCode,
    ).toBe('91');
    expect(
      afipIdentification({ key: 'UNKNOWN', value: '1', category: 'VAT', countries: ['ES'] })
        .afipCode,
    ).toBe('91');
    expect(AR_AFIP_CODES.AR_CPF).toBe('0');
  });

  test('formats only a CUIT-identified VAT', () => {
    expect(formattedVat('30111111118', '80')).toBe('30-11111111-8');
    expect(formattedVat('30111111118', '96')).toBeNull();
    expect(formattedVat(null, '80')).toBeNull();
  });

  test('is_company follows the CUIT prefix and the commercial partner', () => {
    // test_l10n_ar_is_company
    expect(
      l10nArIsCompany({
        afipCode: '80',
        vat: '30714295698',
        countryCode: 'AR',
        isCommercialPartner: true,
      }),
    ).toBe(true);
    expect(
      l10nArIsCompany({
        afipCode: '80',
        vat: '20055361682',
        countryCode: 'AR',
        isCommercialPartner: true,
      }),
    ).toBe(false);
    expect(
      l10nArIsCompany({
        afipCode: '80',
        vat: '30714295698',
        countryCode: 'AR',
        isCommercialPartner: false,
      }),
    ).toBe(false);
    expect(
      l10nArIsCompany({
        afipCode: '80',
        vat: '30714295698',
        countryCode: 'US',
        isCommercialPartner: true,
      }),
    ).toBeNull();
    expect(
      l10nArIsCompany({ afipCode: '80', vat: null, countryCode: 'AR', isCommercialPartner: true }),
    ).toBeNull();
  });

  test('sanitizes an identifier to the number ARCA expects', () => {
    expect(sanitizeIdNumber({ key: 'AR_DNI', value: '34654873' })).toBe(34654873);
    expect(sanitizeIdNumber({ key: 'AR_CUIL', value: '20-34820426-3' })).toBe(20348204263);
    expect(sanitizeIdNumber({ key: 'PASSPORT', value: 'AAB-4587345' })).toBe('AAB4587345');
    expect(sanitizeIdNumber(null)).toBe(0);
  });

  test('a state ID needs a province that issues one', () => {
    // test_l10n_ar_state_required_for_ci
    expect(stateIdRequirementError(true, 'X')).toBeNull();
    expect(stateIdRequirementError(true, 'C')).toContain(
      'The state ID (CI) requires an Argentine state',
    );
    expect(stateIdRequirementError(true, null)).toContain(
      'The state ID (CI) requires an Argentine state',
    );
    expect(stateIdRequirementError(false, null)).toBeNull();
  });
});
