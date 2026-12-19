import { describe, expect, test } from 'bun:test';

import {
  canBeEditedByCurrentCustomer,
  canEditCountry,
  checkBillingAddress,
  checkDeliveryAddress,
  getCurrentPartner,
  getDeliveryAddressDomain,
  getFrontendWritableFields,
  getMandatoryAddressFields,
  getMandatoryBillingAddressFields,
  getMandatoryDeliveryAddressFields,
  getRequiredAddressFields,
  hasConfirmedDocuments,
  isMainContact,
  needsAddress,
  valuesComplete,
} from '../index';

describe('res.partner portal extensions (models/res_partner.py)', () => {
  test('_get_frontend_writable_fields (:11-19)', () => {
    expect([...getFrontendWritableFields()].sort()).toEqual(
      [
        'name',
        'phone',
        'email',
        'street',
        'street2',
        'city',
        'city_id',
        'state_id',
        'country_id',
        'zip',
        'zipcode',
        'vat',
        'parent_name',
      ].sort(),
    );
    expect(getFrontendWritableFields()).not.toBe(getFrontendWritableFields());
  });

  test('base hooks (:21-28, :137-139)', () => {
    expect(canEditCountry()).toBe(true);
    expect(hasConfirmedDocuments()).toBe(false);
    expect(needsAddress()).toBe(true);
  });

  test('_is_main_contact (:30-42)', () => {
    const base = {
      id: 10,
      parentId: null,
      commercialPartnerChildIds: [] as number[],
      commercialPartnerChildTypes: {} as Record<number, string>,
      commercialPartnerUserIds: [] as number[],
    };
    expect(isMainContact(base)).toBe(true);
    expect(
      isMainContact({
        ...base,
        parentId: 1,
        commercialPartnerChildIds: [10],
        commercialPartnerChildTypes: { 10: 'contact' },
      }),
    ).toBe(true);
    expect(
      isMainContact({
        ...base,
        parentId: 1,
        commercialPartnerChildIds: [10, 11],
        commercialPartnerChildTypes: { 10: 'contact', 11: 'contact' },
      }),
    ).toBe(false);
    expect(
      isMainContact({
        ...base,
        id: 12,
        parentId: 1,
        commercialPartnerChildIds: [10],
        commercialPartnerChildTypes: { 10: 'contact' },
      }),
    ).toBe(false);
    expect(
      isMainContact({
        ...base,
        parentId: 1,
        commercialPartnerChildIds: [10],
        commercialPartnerChildTypes: { 10: 'contact' },
        commercialPartnerUserIds: [99],
      }),
    ).toBe(false);
  });

  test('_can_be_edited_by_current_customer (:44-55)', () => {
    expect(
      canBeEditedByCurrentCustomer({
        partnerId: 10,
        currentPartnerId: 10,
        commercialPartnerChildrenIds: [],
      }),
    ).toBe(true);
    expect(
      canBeEditedByCurrentCustomer({
        partnerId: 9,
        currentPartnerId: 7,
        commercialPartnerChildrenIds: [8, 9],
      }),
    ).toBe(true);
    expect(
      canBeEditedByCurrentCustomer({
        partnerId: 10,
        currentPartnerId: 7,
        commercialPartnerChildrenIds: [8, 9],
      }),
    ).toBe(false);
    expect(
      canBeEditedByCurrentCustomer({
        partnerId: 10,
        currentPartnerId: null,
        commercialPartnerChildrenIds: [10],
      }),
    ).toBe(true);
  });

  test('_get_current_partner (:57-61)', () => {
    expect(getCurrentPartner({ isPublic: true, userPartnerId: 4 })).toBeNull();
    expect(getCurrentPartner({ isPublic: false, userPartnerId: 4 })).toBe(4);
  });

  test('_get_delivery_address_domain (:63-67)', () => {
    expect(getDeliveryAddressDomain([3, 4], 3)).toEqual([
      ['id', 'child_of', [3, 4]],
      '|',
      ['type', 'in', ['delivery', 'other']],
      ['id', '=', 3],
    ]);
  });

  test('all() over read values', () => {
    expect(valuesComplete({ name: 'a', email: 'b' }, ['name', 'email'])).toBe(true);
    expect(valuesComplete({ name: 'a', email: '' }, ['name', 'email'])).toBe(false);
    expect(valuesComplete({ zip: 0 }, ['zip'])).toBe(false);
    expect(valuesComplete({ zip: '0' }, ['zip'])).toBe(true);
    expect(valuesComplete({}, [])).toBe(true);
  });

  test('_get_mandatory_address_fields (:141-156)', () => {
    expect([...getMandatoryAddressFields({ code: 'BE' })].sort()).toEqual(
      ['street', 'city', 'country_id'].sort(),
    );
    expect(
      [
        ...getMandatoryAddressFields({
          code: 'BE',
          stateRequired: true,
          zipApplicability: 'required',
        }),
      ].sort(),
    ).toEqual(['street', 'city', 'country_id', 'state_id', 'zip'].sort());
    expect(
      [...getMandatoryAddressFields({ code: 'BR', enforceCities: true, cityCount: 1 })].sort(),
    ).toEqual(['street', 'city_id', 'country_id'].sort());
  });

  test('_get_mandatory_billing_address_fields (:111-122)', () => {
    expect([...getMandatoryBillingAddressFields({}, false)]).toEqual(['name', 'email']);
    expect([...getMandatoryBillingAddressFields({ code: 'BE' })].sort()).toEqual(
      ['name', 'email', 'phone', 'street', 'city', 'country_id'].sort(),
    );
    expect([...getMandatoryDeliveryAddressFields({}, false)]).toEqual(['name', 'email']);
    expect([...getMandatoryDeliveryAddressFields({ code: 'BE' })].sort()).toEqual(
      ['name', 'email', 'phone', 'street', 'city', 'country_id'].sort(),
    );
  });

  test('_get_required_address_fields (:96-109) unions by type', () => {
    expect([...getRequiredAddressFields({ addressType: 'billing', country: {} })].sort()).toEqual(
      ['name', 'email', 'phone', 'street', 'city', 'country_id'].sort(),
    );
    expect([...getRequiredAddressFields({ addressType: 'other', country: {} })]).toEqual([]);
    expect(
      [
        ...getRequiredAddressFields({
          addressType: 'delivery',
          country: {},
          useDeliveryAsBilling: true,
        }),
      ].sort(),
    ).toEqual(['name', 'email', 'phone', 'street', 'city', 'country_id'].sort());
  });

  test('_check_billing_address / _check_delivery_address (:69-94)', () => {
    const values = {
      name: 'A',
      email: 'a@b.c',
      phone: '1',
      street: 's',
      city: 'c',
      country_id: 1,
    };
    expect(checkBillingAddress({ country: {}, values })).toBe(true);
    expect(checkDeliveryAddress({ country: {}, values })).toBe(true);
    expect(checkBillingAddress({ country: {}, values: { ...values, phone: '' } })).toBe(false);
    expect(
      checkBillingAddress({
        country: {},
        values: { ...values, phone: '' },
        addressRequired: false,
      }),
    ).toBe(true);
  });
});
