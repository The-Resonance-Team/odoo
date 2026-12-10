import { describe, expect, test } from 'bun:test';

import {
  computeContactName,
  computeFunction,
  computeLangId,
  computeName,
  computePartnerAddressValues,
  computePartnerName,
  computeWebsite,
} from '../index';

// Odoo 20 source: odoo-old/addons/crm/models/crm_lead.py.
//   _compute_name                   :388-392
//   _compute_contact_name           :394-400
//   _compute_partner_name           :402-408
//   _compute_function               :410-415
//   _compute_website                :417-422
//   _compute_lang_id                :424-438
//   _compute_partner_address_values :444-448
// Helpers: _prepare_contact_name_from_partner :666-668,
// _prepare_partner_name_from_partner :670-678,
// _prepare_address_values_from_partner :658-664.

describe('computeName', () => {
  test('an unnamed lead takes the partner name', () => {
    expect(computeName({ name: null, partnerName: 'Acme' })).toBe("Acme's opportunity");
  });

  test('an empty name counts as unnamed', () => {
    expect(computeName({ name: '', partnerName: 'Acme' })).toBe("Acme's opportunity");
  });

  test('a named lead is kept', () => {
    expect(computeName({ name: 'Deal', partnerName: 'Acme' })).toBe('Deal');
  });

  test('no partner name leaves the lead unnamed', () => {
    expect(computeName({ name: null, partnerName: null })).toBeNull();
  });
});

describe('computeContactName', () => {
  test('no partner resets the contact name', () => {
    expect(computeContactName({ contactName: 'Bob', partner: null })).toBeNull();
  });

  test('a person partner name wins', () => {
    expect(
      computeContactName({ contactName: 'Bob', partner: { name: 'Alice', isCompany: false } }),
    ).toBe('Alice');
  });

  test('a person partner without a name keeps the current value', () => {
    expect(
      computeContactName({ contactName: 'Bob', partner: { name: null, isCompany: false } }),
    ).toBe('Bob');
  });

  test('a company partner contributes nothing', () => {
    expect(
      computeContactName({ contactName: 'Bob', partner: { name: 'Acme', isCompany: true } }),
    ).toBe('Bob');
  });
});

const personPartner = { name: 'Alice', isCompany: false, parentName: null as string | null };

describe('computePartnerName', () => {
  test('no partner resets the partner name', () => {
    expect(computePartnerName({ partnerName: 'Acme', partner: null })).toBeNull();
  });

  test('the parent name wins', () => {
    expect(
      computePartnerName({
        partnerName: 'Old',
        partner: { ...personPartner, parentName: 'Holding' },
      }),
    ).toBe('Holding');
  });

  test('a company without parent uses its own name', () => {
    expect(
      computePartnerName({
        partnerName: 'Old',
        partner: { name: 'Acme', isCompany: true, parentName: null },
      }),
    ).toBe('Acme');
  });

  test('a person without parent keeps the current value', () => {
    expect(computePartnerName({ partnerName: 'Old', partner: personPartner })).toBe('Old');
  });

  test('a company without parent or own name keeps the current value', () => {
    expect(
      computePartnerName({
        partnerName: 'Old',
        partner: { name: '', isCompany: true, parentName: null },
      }),
    ).toBe('Old');
  });
});

describe('computeFunction', () => {
  test('an empty lead value takes the partner value', () => {
    expect(computeFunction({ value: null, partnerValue: 'CEO' })).toBe('CEO');
  });

  test('a partner value wins over the lead value', () => {
    expect(computeFunction({ value: 'CTO', partnerValue: 'CEO' })).toBe('CEO');
  });

  test('the lead value is kept when the partner has none', () => {
    expect(computeFunction({ value: 'CTO', partnerValue: null })).toBe('CTO');
  });

  test('no partner and no lead value stay empty', () => {
    expect(computeFunction({ value: null, partnerValue: null })).toBeNull();
  });
});

describe('computeWebsite', () => {
  test('an empty lead value takes the partner value', () => {
    expect(computeWebsite({ value: null, partnerValue: 'https://acme.test' })).toBe(
      'https://acme.test',
    );
  });

  test('a partner value wins over the lead value', () => {
    expect(computeWebsite({ value: 'https://old.test', partnerValue: 'https://acme.test' })).toBe(
      'https://acme.test',
    );
  });

  test('the lead value is kept when the partner has none', () => {
    expect(computeWebsite({ value: 'https://old.test', partnerValue: null })).toBe(
      'https://old.test',
    );
  });
});

const langIdByCode = new Map<string, bigint | null>([
  ['en_US', 1n],
  ['fr_FR', 2n],
  ['xx_XX', null],
]);

describe('computeLangId', () => {
  test('no partner keeps the lead language', () => {
    expect(computeLangId({ langId: 2n, partner: null, langIdByCode })).toBe(2n);
  });

  test('the partner language is mapped to a lang id', () => {
    expect(computeLangId({ langId: 2n, partner: { lang: 'en_US' }, langIdByCode })).toBe(1n);
  });

  test('a language missing from the map erases the value', () => {
    expect(computeLangId({ langId: 2n, partner: { lang: 'de_DE' }, langIdByCode })).toBeNull();
    expect(computeLangId({ langId: 2n, partner: { lang: null }, langIdByCode })).toBeNull();
  });

  test('a mapped empty id erases the value', () => {
    expect(computeLangId({ langId: 2n, partner: { lang: 'xx_XX' }, langIdByCode })).toBeNull();
  });
});

const leadAddress = {
  street: '1 Lead St',
  street2: null,
  city: 'Lead City',
  zip: '111',
  stateId: 1n,
  countryId: 2n,
};

describe('computePartnerAddressValues', () => {
  test('one set partner field copies the whole partner address', () => {
    expect(
      computePartnerAddressValues({
        partnerAddress: {
          street: null,
          street2: null,
          city: 'Partner City',
          zip: null,
          stateId: null,
          countryId: null,
        },
        leadAddress,
      }),
    ).toEqual({
      street: null,
      street2: null,
      city: 'Partner City',
      zip: null,
      stateId: null,
      countryId: null,
    });
  });

  test('an empty partner address keeps the lead address', () => {
    const empty = {
      street: null,
      street2: null,
      city: null,
      zip: null,
      stateId: null,
      countryId: null,
    };
    expect(computePartnerAddressValues({ partnerAddress: empty, leadAddress })).toEqual(
      leadAddress,
    );
  });

  test('no partner keeps the lead address', () => {
    expect(computePartnerAddressValues({ partnerAddress: null, leadAddress })).toEqual(leadAddress);
  });

  test('a set country alone copies the whole partner address', () => {
    const partnerAddress = {
      street: '9 Partner St',
      street2: null,
      city: null,
      zip: null,
      stateId: null,
      countryId: 5n,
    };
    expect(computePartnerAddressValues({ partnerAddress, leadAddress })).toEqual(partnerAddress);
  });
});
