import { describe, expect, test } from 'bun:test';

import {
  type CountryRef,
  type RecipientRecordInput,
  formatRecordPhone,
  getCountryByRecord,
  getCountryField,
  getNumberFields,
  getRecipientsInfo,
  resolvePhoneCountry,
  resolvePhoneNumber,
} from '../index';
import { createFakeProvider } from './fake-provider';

// Odoo 20 source: odoo-old/addons/phone_validation/models/models.py
//   _phone_get_number_fields :16-21
//   _phone_get_country       :23-46
//   _phone_get_country_field :48-51
//   _phone_format            :53-96
//   _phone_get_recipients_info :147-246
// No Odoo unit test covers these helpers directly; expected values are
// transcribed from the source. See docs/diff/phone-validation.md.

const provider = createFakeProvider();
const belgium: CountryRef = { id: 20, code: 'BE', phoneCode: 32 };
const unitedStates: CountryRef = { id: 233, code: 'US', phoneCode: 1 };

describe('getNumberFields', () => {
  test('mobile comes before phone, wherever they sit in the model', () => {
    expect(getNumberFields(['phone', 'email', 'mobile'])).toEqual(['mobile', 'phone']);
  });

  test('a model without phone fields has none', () => {
    expect(getNumberFields(['email', 'name'])).toEqual([]);
  });
});

describe('getCountryField', () => {
  test('country_id is used when the model has it', () => {
    expect(getCountryField(['name', 'country_id'])).toBe('country_id');
  });

  test('a model without country_id has no country field', () => {
    expect(getCountryField(['name'])).toBeNull();
  });
});

describe('getCountryByRecord', () => {
  test('the record country wins over partner countries', () => {
    const countries = getCountryByRecord([
      { id: 1, country: belgium, partnerCountries: [[unitedStates]] },
    ]);
    expect(countries.get(1)).toEqual(belgium);
  });

  test('the first country of the last non-empty partner field is used', () => {
    const countries = getCountryByRecord([
      { id: 2, country: null, partnerCountries: [[], [unitedStates]] },
      { id: 3, country: null, partnerCountries: [[belgium], [unitedStates]] },
    ]);
    expect(countries.get(2)).toEqual(unitedStates);
    expect(countries.get(3)).toEqual(unitedStates);
  });

  test('a record without any country is absent from the map', () => {
    const countries = getCountryByRecord([{ id: 4, country: null, partnerCountries: [[]] }]);
    expect(countries.has(4)).toBe(false);
  });
});

describe('resolvePhoneNumber', () => {
  const base = { fname: null, number: null, numberFields: ['mobile', 'phone'] };

  test('an explicit number wins', () => {
    expect(resolvePhoneNumber({ ...base, number: '111', recordValues: { mobile: '222' } })).toBe(
      '111',
    );
  });

  test('an explicit field name restricts the lookup', () => {
    expect(
      resolvePhoneNumber({
        ...base,
        fname: 'phone',
        recordValues: { mobile: '222', phone: '333' },
      }),
    ).toBe('333');
  });

  test('the first non-empty number field is used', () => {
    expect(resolvePhoneNumber({ ...base, recordValues: { mobile: null, phone: '333' } })).toBe(
      '333',
    );
  });

  test('no number anywhere stays empty', () => {
    expect(resolvePhoneNumber({ ...base, recordValues: { mobile: null } })).toBeNull();
  });
});

describe('resolvePhoneCountry', () => {
  test('the explicit country wins', () => {
    expect(
      resolvePhoneCountry({
        country: belgium,
        recordCountry: unitedStates,
        companyCountry: null,
      }),
    ).toEqual(belgium);
  });

  test('the record country is the fallback', () => {
    expect(
      resolvePhoneCountry({ country: null, recordCountry: unitedStates, companyCountry: belgium }),
    ).toEqual(unitedStates);
  });

  test('the company country is the last fallback', () => {
    expect(
      resolvePhoneCountry({ country: null, recordCountry: null, companyCountry: belgium }),
    ).toEqual(belgium);
  });
});

describe('formatRecordPhone', () => {
  const base = {
    fname: null,
    number: null,
    numberFields: ['mobile', 'phone'],
    recordValues: {},
    country: null,
    recordCountry: null,
    companyCountry: null,
  };

  test('the record number is formatted E164 with the record country', () => {
    expect(
      formatRecordPhone(
        {
          ...base,
          recordValues: { phone: '0456998877' },
          recordCountry: belgium,
        },
        provider,
      ),
    ).toBe('+32456998877');
  });

  test('the company country is used when the record has none', () => {
    expect(
      formatRecordPhone(
        {
          ...base,
          number: '0456998877',
          companyCountry: belgium,
        },
        provider,
      ),
    ).toBe('+32456998877');
  });

  test('an empty number stays empty', () => {
    expect(formatRecordPhone(base, provider)).toBeNull();
  });
});

describe('getRecipientsInfo', () => {
  const mobile = { field: 'mobile', raw: '0470 11 22 33', formatted: '+32470112233' };
  const phone = { field: 'phone', raw: '02 555 01 00', formatted: null };

  test('a formattable record number wins over the partners', () => {
    const records: RecipientRecordInput[] = [
      {
        id: 1,
        fields: [mobile, phone],
        partners: [
          {
            id: 9,
            fields: [{ field: 'phone', raw: '+1 202 555 0182', formatted: '+12025550182' }],
          },
        ],
      },
    ];
    expect(getRecipientsInfo(records, ['mobile', 'phone']).get(1)).toEqual({
      partnerIndex: 0,
      sanitized: '+32470112233',
      number: '0470 11 22 33',
      partnerStore: false,
      fieldStore: 'mobile',
    });
  });

  test('without a record number the first formattable partner number is used', () => {
    const records: RecipientRecordInput[] = [
      {
        id: 2,
        fields: [phone],
        partners: [
          { id: 9, fields: [{ field: 'phone', raw: 'bad', formatted: null }] },
          {
            id: 10,
            fields: [{ field: 'phone', raw: '+1 202 555 0182', formatted: '+12025550182' }],
          },
        ],
      },
    ];
    expect(getRecipientsInfo(records, ['mobile', 'phone']).get(2)).toEqual({
      partnerIndex: 1,
      sanitized: '+12025550182',
      number: '+1 202 555 0182',
      partnerStore: true,
      fieldStore: 'phone',
    });
  });

  test('an unformattable partner falls back to its phone field', () => {
    const records: RecipientRecordInput[] = [
      {
        id: 3,
        fields: [],
        partners: [{ id: 9, fields: [{ field: 'phone', raw: 'bad', formatted: null }] }],
      },
    ];
    expect(getRecipientsInfo(records, ['mobile', 'phone']).get(3)).toEqual({
      partnerIndex: 0,
      sanitized: null,
      number: 'bad',
      partnerStore: true,
      fieldStore: 'phone',
    });
  });

  test('without partner fallback the first raw number is kept', () => {
    const rawMobile = { field: 'mobile', raw: '0470 11 22 33', formatted: null };
    const records: RecipientRecordInput[] = [
      { id: 4, fields: [phone, rawMobile], partners: [{ id: 9, fields: [rawMobile] }] },
    ];
    expect(
      getRecipientsInfo(records, ['mobile', 'phone'], { partnerFallback: false }).get(4),
    ).toEqual({
      partnerIndex: null,
      sanitized: null,
      number: '0470 11 22 33',
      partnerStore: false,
      fieldStore: 'mobile',
    });
  });

  test('an empty record with no partner yields the first field and no number', () => {
    const records: RecipientRecordInput[] = [{ id: 5, fields: [], partners: [] }];
    expect(getRecipientsInfo(records, ['mobile', 'phone']).get(5)).toEqual({
      partnerIndex: null,
      sanitized: null,
      number: null,
      partnerStore: false,
      fieldStore: 'mobile',
    });
  });

  test('forceField restricts the record lookup to one field', () => {
    const records: RecipientRecordInput[] = [{ id: 6, fields: [mobile, phone], partners: [] }];
    expect(getRecipientsInfo(records, ['mobile', 'phone'], { forceField: 'phone' }).get(6)).toEqual(
      {
        partnerIndex: null,
        sanitized: null,
        number: '02 555 01 00',
        partnerStore: false,
        fieldStore: 'phone',
      },
    );
  });
});
