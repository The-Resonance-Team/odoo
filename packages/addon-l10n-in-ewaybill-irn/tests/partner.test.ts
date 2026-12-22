import { describe, expect, test } from 'bun:test';

import {
  extractDigits,
  getPartnerDetails,
  type IrnPartner,
} from '@odoo/addon-l10n-in-ewaybill-irn';

// Source: odoo-old/addons/l10n_in_edi/models/account_move.py:438-494 and
// odoo-old/addons/l10n_in/models/account_invoice.py:558-563 (Odoo 20).

const fullPartner: IrnPartner = {
  id: 2,
  name: 'partner_b',
  street: 'Sangeet Samrat Naushad Ali Rd',
  street2: 'Andheri East',
  city: 'Mumbai',
  zip: '400052',
  email: 'partner@example.com',
  phone: '+91 98765 43210',
  vat: '27AAAAA0000A1Z5',
  countryCode: 'IN',
  stateTin: '27',
  commercialPartnerName: 'Partner B SARL',
};

describe('extractDigits', () => {
  test('concatenates digit runs', () => {
    expect(extractDigits('370 421-A1')).toBe('3704211');
    expect(extractDigits('+91 98765 43210')).toBe('919876543210');
  });

  test('empty values have no digits', () => {
    expect(extractDigits('')).toBe('');
    expect(extractDigits(null)).toBe('');
    expect(extractDigits('no digits')).toBe('');
  });
});

describe('getPartnerDetails', () => {
  test('default options: address, phone, email, legal name and GSTIN', () => {
    expect(getPartnerDetails(fullPartner)).toEqual({
      Addr1: 'Sangeet Samrat Naushad Ali Rd',
      Addr2: 'Andheri East',
      Loc: 'Mumbai',
      Pin: 400052,
      Stcd: '27',
      Em: 'partner@example.com',
      Ph: '919876543210',
      LglNm: 'Partner B SARL',
      GSTIN: '27AAAAA0000A1Z5',
    });
  });

  test('setVat false writes Nm instead of LglNm/GSTIN', () => {
    expect(getPartnerDetails(fullPartner, { setVat: false })).toEqual({
      Addr1: 'Sangeet Samrat Naushad Ali Rd',
      Addr2: 'Andheri East',
      Loc: 'Mumbai',
      Pin: 400052,
      Stcd: '27',
      Em: 'partner@example.com',
      Ph: '919876543210',
      Nm: 'partner_b',
    });
  });

  test('setPhoneAndEmail false drops Em and Ph', () => {
    const details = getPartnerDetails(fullPartner, { setPhoneAndEmail: false });
    expect(details.Em).toBeUndefined();
    expect(details.Ph).toBeUndefined();
  });

  test('a missing vat falls back to URP', () => {
    expect(getPartnerDetails({ ...fullPartner, vat: null }).GSTIN).toBe('URP');
  });

  test('an unset partner is all empty defaults', () => {
    expect(getPartnerDetails(null)).toEqual({
      Addr1: '',
      Loc: '',
      Pin: '',
      Stcd: '',
      LglNm: undefined,
      GSTIN: 'URP',
    });
  });

  test('street2 is kept only between 3 and 100 characters', () => {
    expect(getPartnerDetails({ street2: 'ab' }).Addr2).toBeUndefined();
    expect(getPartnerDetails({ street2: 'abc' }).Addr2).toBe('abc');
    expect(getPartnerDetails({ street2: 'a'.repeat(101) }).Addr2).toBeUndefined();
  });

  test('zip digits become an integer pin, all-zero digits become empty', () => {
    expect(getPartnerDetails({ zip: '370 421' }).Pin).toBe(370421);
    expect(getPartnerDetails({ zip: '000000' }).Pin).toBe('');
    expect(getPartnerDetails({ zip: null }).Pin).toBe('');
  });

  test('invalid email and phone are dropped', () => {
    expect(getPartnerDetails({ email: 'bad@' }).Em).toBeUndefined();
    expect(getPartnerDetails({ email: 'a@b' }).Em).toBeUndefined();
    expect(getPartnerDetails({ phone: '12345' }).Ph).toBeUndefined();
  });

  test('POS is written only when a state record was passed', () => {
    expect(getPartnerDetails(fullPartner).POS).toBeUndefined();
    expect(getPartnerDetails(fullPartner, { posStateTin: '' }).POS).toBe('');
    expect(getPartnerDetails(fullPartner, { posStateTin: '24' }).POS).toBe('24');
  });

  test('overseas forces URP/999999/96 only outside India', () => {
    expect(getPartnerDetails(fullPartner, { isOverseas: true })).toMatchObject({
      GSTIN: '27AAAAA0000A1Z5',
      Pin: 400052,
      Stcd: '27',
    });
    expect(
      getPartnerDetails({ ...fullPartner, countryCode: 'US' }, { isOverseas: true }),
    ).toMatchObject({
      GSTIN: 'URP',
      Pin: 999999,
      Stcd: '96',
      POS: '96',
    });
    expect(getPartnerDetails({ countryCode: null }, { isOverseas: true })).toMatchObject({
      GSTIN: 'URP',
      Pin: 999999,
      Stcd: '96',
      POS: '96',
    });
  });
});
