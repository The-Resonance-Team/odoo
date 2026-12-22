import { describe, expect, test } from 'bun:test';

import {
  hrPartyEndpointId,
  hrPartyIdentification,
  hrSellerContact,
  stripHrVatChars,
} from '@odoo/addon-l10n-hr-edi';

describe('CIUS HR party values', () => {
  test("str.strip('HR') removes every leading and trailing H or R", () => {
    expect(stripHrVatChars('HR68139364755')).toBe('68139364755');
    expect(stripHrVatChars('RH123HR')).toBe('123');
    expect(stripHrVatChars('HRHR123')).toBe('123');
  });

  test('the endpoint prefers the personal OIB, then HR_EN, then the VAT', () => {
    expect(
      hrPartyEndpointId({
        commercialPartner: { personalOib: '68139364755', vat: 'HR68139364755' },
      }),
    ).toEqual({ text: '68139364755', schemeId: '9934' });
    expect(
      hrPartyEndpointId({
        commercialPartner: { personalOib: null, hrEn: '12345678901', vat: 'HR68139364755' },
      }),
    ).toEqual({ text: '12345678901', schemeId: '0088' });
    expect(hrPartyEndpointId({ commercialPartner: { vat: 'HR68139364755' } })).toEqual({
      text: '68139364755',
      schemeId: '9934',
    });
  });

  test('the party identification embeds the scheme, id and business unit', () => {
    expect(
      hrPartyIdentification({
        commercialPartner: { personalOib: '68139364755', businessUnitCode: '12345' },
      }),
    ).toEqual([{ 'cbc:ID': { _text: '9934:68139364755::HR99:12345', schemeID: null } }]);
    expect(
      hrPartyIdentification({
        commercialPartner: { personalOib: '68139364755' },
      }),
    ).toEqual([{ 'cbc:ID': { _text: '9934:68139364755', schemeID: null } }]);
  });

  test('the HR_EN branch never appends the business unit code', () => {
    expect(
      hrPartyIdentification({
        commercialPartner: { hrEn: '12345678901', businessUnitCode: '12345' },
      }),
    ).toEqual([{ 'cbc:ID': { _text: '0088:12345678901', schemeID: null } }]);
  });

  test('the VAT branch appends the business unit code', () => {
    expect(
      hrPartyIdentification({
        commercialPartner: { vat: 'HR68139364755', businessUnitCode: '12345' },
      }),
    ).toEqual([{ 'cbc:ID': { _text: '9934:68139364755::HR99:12345', schemeID: null } }]);
  });

  test('the seller contact carries the operator OIB and label', () => {
    expect(hrSellerContact({ operatorOib: '01234567896', operatorName: 'Operator' })).toEqual({
      'cac:SellerContact': {
        'cbc:ID': { _text: '01234567896' },
        'cbc:Name': { _text: 'Operator' },
      },
    });
  });
});
