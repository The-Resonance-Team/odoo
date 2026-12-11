import { describe, expect, test } from 'bun:test';

import {
  SERVICE_PACK_IDENTIFIER_UNIQUE_MESSAGE,
  SERVICE_TECHNICAL_NAME_UNIQUE_MESSAGE,
  checkServicePackIdentifierUnique,
  checkTechnicalNameUnique,
  computeServiceInformationValues,
  computeServicePackDisplayName,
  computeServicePackValues,
} from '../index';

// Odoo source: odoo-old/addons/iap/models/iap_service.py and
// iap_service_pack.py (pinned 67611077d3ee).

describe('computeServicePackDisplayName', () => {
  // iap_service_pack.py:20-23 (_compute_display_name)
  test('an integer balance rounds the credit to an int', () => {
    expect(
      computeServicePackDisplayName({
        name: 'Pack',
        credit: 12.7,
        price: 10,
        integerBalance: true,
        unitName: 'credits',
      }),
    ).toBe('Pack - 13 credits (10.0 EUR)');
  });

  test('a non-integer balance keeps 4 decimals and the float price', () => {
    expect(
      computeServicePackDisplayName({
        name: 'Pack',
        credit: 1.23456,
        price: 9.5,
        integerBalance: false,
        unitName: 'credits',
      }),
    ).toBe('Pack - 1.2346 credits (9.5 EUR)');
  });
});

describe('unique constraints', () => {
  // iap_service.py:18-21
  test('technical names are unique', () => {
    expect(checkTechnicalNameUnique('sms', ['sms', 'mail'])).toBe(
      SERVICE_TECHNICAL_NAME_UNIQUE_MESSAGE,
    );
    expect(checkTechnicalNameUnique('iap', ['sms', 'mail'])).toBeNull();
  });

  // iap_service_pack.py:15-18
  test('service pack identifiers are unique', () => {
    expect(checkServicePackIdentifierUnique(1, [1, 2])).toBe(
      SERVICE_PACK_IDENTIFIER_UNIQUE_MESSAGE,
    );
    expect(checkServicePackIdentifierUnique(3, [1, 2])).toBeNull();
  });
});

describe('service information values', () => {
  const pack = { id: 7, name: 'Pack', credit: 10, price: 5.5 };

  // iap_account.py:200-206 (pack create values)
  test('a pack becomes a service pack row', () => {
    expect(computeServicePackValues(3, pack)).toEqual({
      name: 'Pack',
      credit: 10,
      price: 5.5,
      serviceId: 3,
      iapServicePackIdentifier: 7,
    });
  });

  // iap_account.py:195-207 (service write values)
  test('missing descriptions become empty strings and packs are mapped', () => {
    expect(computeServiceInformationValues(3, { packs: [pack] })).toEqual({
      description: '',
      priceDescription: '',
      packIds: [
        {
          name: 'Pack',
          credit: 10,
          price: 5.5,
          serviceId: 3,
          iapServicePackIdentifier: 7,
        },
      ],
    });
    expect(
      computeServiceInformationValues(3, { description: 'd', price_description: 'p' }),
    ).toEqual({
      description: 'd',
      priceDescription: 'p',
      packIds: [],
    });
  });
});
