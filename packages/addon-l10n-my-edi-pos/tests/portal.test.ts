import { describe, expect, test } from 'bun:test';

import {
  isMalaysianCompany,
  parsePortalAddressFormData,
  portalAddressFormValues,
  validatePortalAddressValues,
  type PortalAddressValidation,
} from '@odoo/addon-l10n-my-edi-pos';

const emptyBase: PortalAddressValidation = {
  invalidFields: new Set(),
  missingFields: new Set(),
  errorMessages: [],
};

describe('isMalaysianCompany (portal.py:8-10)', () => {
  test('only MY is Malaysian', () => {
    expect(isMalaysianCompany('MY')).toBe(true);
    expect(isMalaysianCompany('SG')).toBe(false);
    expect(isMalaysianCompany(null)).toBe(false);
  });
});

describe('portalAddressFormValues (portal.py:12-26)', () => {
  test('BRN is removed from the selectable identification types', () => {
    const values = portalAddressFormValues({
      identificationTypes: { NRIC: 'NRIC', BRN: 'BRN', PASSPORT: 'Passport' },
      industrialClassificationIds: [1, 2],
      defaultIndustrialClassificationId: 1,
    });
    expect(values.identificationTypes).toEqual({ NRIC: 'NRIC', PASSPORT: 'Passport' });
    expect(values.industrialClassificationIds).toEqual([1, 2]);
    expect(values.defaultIndustrialClassificationId).toBe(1);
  });

  test('the input record is not mutated', () => {
    const identificationTypes = { BRN: 'BRN' };
    portalAddressFormValues({
      identificationTypes,
      industrialClassificationIds: [],
      defaultIndustrialClassificationId: null,
    });
    expect(identificationTypes).toEqual({ BRN: 'BRN' });
  });
});

describe('parsePortalAddressFormData (portal.py:28-53)', () => {
  test('a Malaysian person with an id number but no VAT gets the general public TIN', () => {
    const values = parsePortalAddressFormData({
      companyType: 'person',
      countryCode: 'MY',
      addressValues: { l10n_my_identification_number: '830503114923' },
    });
    expect(values.vat).toBe('EI00000000010');
  });

  test('a non-Malaysian person falls back to the Malaysian TIN field', () => {
    const values = parsePortalAddressFormData({
      companyType: 'person',
      countryCode: 'SG',
      addressValues: { l10n_my_identification_number: 'A00000000' },
    });
    expect(values.l10n_my_edi_malaysian_tin).toBe('EI00000000010');
    expect(values.vat).toBeUndefined();
  });

  test('a Malaysian person with a VAT but no id number gets the placeholder', () => {
    const values = parsePortalAddressFormData({
      companyType: 'person',
      countryCode: 'MY',
      addressValues: { vat: 'C2584563200' },
    });
    expect(values.l10n_my_identification_number).toBe('000000000000');
  });

  test('the id placeholder is not added outside Malaysia', () => {
    const values = parsePortalAddressFormData({
      companyType: 'person',
      countryCode: 'SG',
      addressValues: { l10n_my_edi_malaysian_tin: 'EI00000000010' },
    });
    expect(values.l10n_my_identification_number).toBeUndefined();
  });

  test('a company always gets the BRN type', () => {
    const values = parsePortalAddressFormData({
      companyType: 'company',
      countryCode: 'MY',
      addressValues: { l10n_my_identification_number: '202001234567' },
    });
    expect(values.l10n_my_identification_type).toBe('BRN');
    expect(values.l10n_my_identification_number).toBe('202001234567');
  });

  test('a non-Malaysian company without id number gets the placeholder', () => {
    const values = parsePortalAddressFormData({
      companyType: 'company',
      countryCode: 'SG',
      addressValues: {},
    });
    expect(values.l10n_my_identification_number).toBe('000000000000');
  });

  test('a Malaysian company without id number gets no placeholder', () => {
    const values = parsePortalAddressFormData({
      companyType: 'company',
      countryCode: 'MY',
      addressValues: {},
    });
    expect(values.l10n_my_identification_number).toBeUndefined();
  });

  test('the input values are not mutated', () => {
    const addressValues = { l10n_my_identification_number: '830503114923' };
    parsePortalAddressFormData({ companyType: 'person', countryCode: 'MY', addressValues });
    expect(addressValues).toEqual({ l10n_my_identification_number: '830503114923' });
  });
});

describe('validatePortalAddressValues (portal.py:55-115)', () => {
  const validate = (input: {
    addressValues: Record<string, unknown>;
    companyType: string;
    isMyUser: boolean;
  }) => validatePortalAddressValues({ ...input, base: emptyBase });

  test('a Malaysian person needs an id number or a TIN', () => {
    const result = validate({ addressValues: {}, companyType: 'person', isMyUser: true });
    expect([...result.missingFields].sort()).toEqual(['l10n_my_identification_number', 'vat']);
    expect(result.errorMessages).toEqual([
      'Please provide at least an Identification Number or a TIN (Income Tax Number) to issue an invoice',
    ]);
  });

  test('a non-Malaysian person needs a passport', () => {
    const result = validate({
      addressValues: { l10n_my_identification_number: '830503114923' },
      companyType: 'person',
      isMyUser: false,
    });
    expect(result.errorMessages).toEqual(['Some fields are missing or have wrong values']);
    expect([...result.missingFields]).toEqual(['l10n_my_identification_type']);
  });

  test('a non-Malaysian person with a passport passes', () => {
    const result = validate({
      addressValues: {
        l10n_my_identification_type: 'PASSPORT',
        l10n_my_identification_number: 'A00000000',
      },
      companyType: 'person',
      isMyUser: false,
    });
    expect(result.errorMessages).toEqual([]);
    expect(result.missingFields.size).toBe(0);
  });

  test('a Malaysian company needs a BRN and a TIN', () => {
    const result = validate({ addressValues: {}, companyType: 'company', isMyUser: true });
    expect([...result.missingFields].sort()).toEqual(['l10n_my_identification_number', 'vat']);
    expect(result.errorMessages).toEqual([
      'Please enter your Business Registration Number (BRN) and TIN (Income Tax Number) to proceed.',
    ]);
  });

  test('a non-Malaysian company needs the Malaysian TIN', () => {
    const result = validate({ addressValues: {}, companyType: 'company', isMyUser: false });
    expect([...result.missingFields]).toEqual(['l10n_my_edi_malaysian_tin']);
    expect(result.errorMessages).toEqual(['Malaysian VAT is required to process invoice']);
  });

  test('an NRIC longer than 12 characters is invalid', () => {
    const result = validate({
      addressValues: {
        l10n_my_identification_type: 'NRIC',
        l10n_my_identification_number: '8305031149231',
      },
      companyType: 'other',
      isMyUser: true,
    });
    expect(result.errorMessages).toEqual(['Please add a valid identification number']);
    expect([...result.missingFields]).toEqual(['l10n_my_identification_number']);
  });

  test('a BRN of 20 characters is accepted, 21 is not', () => {
    const twenty = validate({
      addressValues: {
        l10n_my_identification_type: 'BRN',
        l10n_my_identification_number: '1'.repeat(20),
      },
      companyType: 'other',
      isMyUser: true,
    });
    expect(twenty.errorMessages).toEqual([]);
    const twentyOne = validate({
      addressValues: {
        l10n_my_identification_type: 'BRN',
        l10n_my_identification_number: '1'.repeat(21),
      },
      companyType: 'other',
      isMyUser: true,
    });
    expect(twentyOne.errorMessages).toEqual(['Please add a valid identification number']);
  });

  test('the base validation is kept', () => {
    const base: PortalAddressValidation = {
      invalidFields: new Set(['street']),
      missingFields: new Set(['city']),
      errorMessages: ['base error'],
    };
    const result = validatePortalAddressValues({
      addressValues: {},
      companyType: 'other',
      isMyUser: true,
      base,
    });
    expect(result.invalidFields).toEqual(new Set(['street']));
    expect(result.missingFields).toEqual(new Set(['city']));
    expect(result.errorMessages).toEqual(['base error']);
  });
});
