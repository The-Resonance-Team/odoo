import { describe, expect, test } from 'bun:test';

import { isNifLengthValid, isSpanishFiscalCountry, verifactuPartnerValues } from '../index';

describe('partner helpers (res_partner.py:7-10)', () => {
  test('values carry the ID info and the truncated name', () => {
    expect(verifactuPartnerValues({ NIF: 'F35999705' }, 'partner_b')).toEqual({
      NIF: 'F35999705',
      NombreRazon: 'partner_b',
    });
    expect(
      verifactuPartnerValues(
        { IDOtro: { IDType: '03', ID: 'X1234567', CodigoPais: 'US' } },
        'VF Foreign Partner (Passport)',
      ),
    ).toEqual({
      IDOtro: { IDType: '03', ID: 'X1234567', CodigoPais: 'US' },
      NombreRazon: 'VF Foreign Partner (Passport)',
    });
  });

  test('the name is truncated to 120 characters and defaults to the empty string', () => {
    expect(verifactuPartnerValues({ NIF: 'A39200019' }, 'x'.repeat(200)).NombreRazon).toHaveLength(
      120,
    );
    expect(verifactuPartnerValues({ NIF: 'A39200019' }, null).NombreRazon).toBe('');
  });

  test('NIF length and Spanish fiscal country checks', () => {
    expect(isNifLengthValid('A39200019')).toBe(true);
    expect(isNifLengthValid('A3920001')).toBe(false);
    expect(isNifLengthValid(null)).toBe(false);
    expect(isSpanishFiscalCountry('ES')).toBe(true);
    expect(isSpanishFiscalCountry('FR')).toBe(false);
    expect(isSpanishFiscalCountry(null)).toBe(false);
  });
});
