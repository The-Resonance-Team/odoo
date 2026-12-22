import { describe, expect, test } from 'bun:test';

import {
  getEdiPartnerDetails,
  optionalFieldValidation,
  strictPartnerValidation,
} from '@odoo/addon-l10n-in-edi';

import {
  companyPartner,
  makePartner,
  partnerA,
  overseasPartner,
  stateGj,
  stateMh,
} from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/models/account_move.py:203-222,
// 439-494 and models/res_partner.py:10-34 (Odoo 20 @ 67611077d3ee).

describe('getEdiPartnerDetails', () => {
  test('seller details: address, legal name and GSTIN', () => {
    expect(getEdiPartnerDetails(companyPartner)).toEqual({
      Addr1: 'Khodiyar Chowk',
      Loc: 'Amreli',
      Pin: 365220,
      Stcd: '24',
      Addr2: 'Sala Number 3',
      LglNm: 'Default Company',
      GSTIN: '24AAGCC7144L6ZE',
    });
  });

  test('place of supply is added as POS', () => {
    expect(getEdiPartnerDetails(partnerA, { posState: stateMh })).toEqual({
      Addr1: 'Karansinhji Rd',
      Loc: 'Rajkot',
      Pin: 360001,
      Stcd: '24',
      Addr2: 'Karanpara',
      POS: '27',
      LglNm: 'Partner Intra State',
      GSTIN: '24ABCPM8965E1ZE',
    });
  });

  test('overseas partner gets URP, 999999 and state 96', () => {
    expect(getEdiPartnerDetails(overseasPartner, { isOverseas: true })).toEqual({
      Addr1: 'Block no. 402',
      Loc: 'Some city',
      Pin: 999999,
      Stcd: '96',
      POS: '96',
      LglNm: 'Overseas',
      GSTIN: 'URP',
    });
  });

  test('setVat false adds Nm instead of LglNm/GSTIN', () => {
    const details = getEdiPartnerDetails(partnerA, { setVat: false });
    expect(details.Nm).toBe('Partner Intra State');
    expect(details.LglNm).toBeUndefined();
    expect(details.GSTIN).toBeUndefined();
  });

  test('valid email and phone are added, invalid street2 is skipped', () => {
    const partner = makePartner({
      street2: 'ab',
      email: 'test@example.com',
      phone: '+91 98765 43210',
    });
    const details = getEdiPartnerDetails(partner);
    expect(details.Em).toBe('test@example.com');
    expect(details.Ph).toBe('919876543210');
    expect(details.Addr2).toBeUndefined();
  });

  test('setPhoneAndEmail false skips both', () => {
    const details = getEdiPartnerDetails(
      makePartner({ email: 'test@example.com', phone: '9876543210' }),
      { setPhoneAndEmail: false },
    );
    expect(details.Em).toBeUndefined();
    expect(details.Ph).toBeUndefined();
  });

  test('GSTIN falls back to URP and a missing zip to an empty Pin', () => {
    const details = getEdiPartnerDetails(makePartner({ vat: null, zip: null }));
    expect(details.GSTIN).toBe('URP');
    expect(details.Pin).toBe('');
  });
});

describe('optionalFieldValidation', () => {
  test('invalid email, phone and street2 produce Odoo messages', () => {
    expect(
      optionalFieldValidation(makePartner({ email: 'invalid', phone: '123', street2: 'ab' })),
    ).toEqual([
      '- Email: invalid or longer than 100 characters.',
      '- Phone number: must be 10–12 digits.',
      '- Street2: must be 3–100 characters.',
    ]);
  });

  test('valid values produce no message', () => {
    expect(
      optionalFieldValidation(
        makePartner({ email: 'test@example.com', phone: '+91 98765 43210', street2: 'Plot 1' }),
      ),
    ).toEqual([]);
  });

  test('an email longer than 100 characters is invalid', () => {
    const longEmail = `${'a'.repeat(95)}@example.com`;
    expect(optionalFieldValidation(makePartner({ email: longEmail }))).toEqual([
      '- Email: invalid or longer than 100 characters.',
    ]);
  });
});

describe('strictPartnerValidation', () => {
  test('a complete Indian partner passes', () => {
    expect(strictPartnerValidation(partnerA)).toEqual([]);
  });

  test('missing and malformed fields are reported with the display name first', () => {
    const partner = makePartner({
      displayName: 'Bad Partner',
      street: null,
      city: 'ab',
      zip: '012345',
      state: { name: 'G', tin: '00' },
    });
    expect(strictPartnerValidation(partner)).toEqual([
      'Bad Partner',
      '- Street required min 3 and max 100 characters',
      '- City required min 3 and max 100 characters',
      '- State required min 3 and max 50 characters',
      '- ZIP code required 6 digits ranging from 100000 to 999999',
      '- State TIN Number must be exactly 2 digits.',
    ]);
  });

  test('state, zip and TIN are only checked for Indian partners', () => {
    const partner = makePartner({
      countryCode: 'US',
      state: null,
      zip: '123',
      street: 'Main Street',
      city: 'Peebles',
    });
    expect(strictPartnerValidation(partner)).toEqual([]);
  });

  test('the state checks run with a missing state for Indian partners', () => {
    const partner = makePartner({ state: null, zip: '360001' });
    expect(strictPartnerValidation(partner)).toEqual([
      partner.displayName!,
      '- State required min 3 and max 50 characters',
      '- State TIN Number must be exactly 2 digits.',
    ]);
  });

  test('a state with a TIN but no name is also invalid', () => {
    const partner = makePartner({ state: { ...stateGj, name: null } });
    expect(strictPartnerValidation(partner)).toContain(
      '- State required min 3 and max 50 characters',
    );
  });
});
