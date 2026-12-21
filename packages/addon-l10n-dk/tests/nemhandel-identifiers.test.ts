import { describe, expect, test } from 'bun:test';

import {
  APPLICATION_RESPONSE_CUSTOMISATION_ID,
  NEMHANDEL_IDENTIFIER_TYPES,
  NEMHANDEL_PROXY_STATES,
  computeIsUsingNemhandel,
  computeNemhandelIdentifierType,
  computeNemhandelIdentifierValue,
  computeNemhandelResponseSupport,
  nemhandelEdiIdentification,
  nemhandelSendFormatError,
  splitVat,
} from '../index';

describe('splitVat', () => {
  test('strips a known country prefix and normalizes separators', () => {
    expect(splitVat('DK12345674')).toEqual({ countryCode: 'DK', vatNumber: '12345674' });
    expect(splitVat('DK 12 34 56 74')).toEqual({ countryCode: 'DK', vatNumber: '12345674' });
    expect(splitVat('be0897.223.670')).toEqual({ countryCode: 'BE', vatNumber: '0897223670' });
  });

  test('keeps a prefix-less number and maps void values to an empty number', () => {
    expect(splitVat('12345674')).toEqual({ countryCode: '', vatNumber: '12345674' });
    expect(splitVat('/')).toEqual({ countryCode: '', vatNumber: '' });
    // Odoo takes the two-letter prefix before the void check, so 'na' is country 'NA'.
    expect(splitVat('na')).toEqual({ countryCode: 'NA', vatNumber: '' });
    expect(splitVat(null, 'DK')).toEqual({ countryCode: 'DK', vatNumber: '' });
  });
});

describe('res.partner Nemhandel computes', () => {
  test('a Danish partner defaults the endpoint type to CVR', () => {
    expect(computeNemhandelIdentifierType({ countryCode: 'DK', currentType: null })).toBe('0184');
    expect(computeNemhandelIdentifierType({ countryCode: 'DK', currentType: '0088' })).toBe('0088');
    expect(computeNemhandelIdentifierType({ countryCode: 'BE', currentType: '0184' })).toBeNull();
    expect(computeNemhandelIdentifierType({ countryCode: null, currentType: '0184' })).toBeNull();
  });

  test('a user-changed endpoint value is never overridden', () => {
    expect(
      computeNemhandelIdentifierValue({
        countryCode: 'DK',
        currentValue: '11111111',
        originValue: '22222222',
        identifierType: '0184',
        cvr: 'DK33333333',
      }),
    ).toBe('11111111');
  });

  test('a Danish CVR endpoint uses the CVR number part', () => {
    expect(
      computeNemhandelIdentifierValue({
        countryCode: 'DK',
        currentValue: '22222222',
        originValue: '22222222',
        identifierType: '0184',
        cvr: 'DK12345674',
      }),
    ).toBe('12345674');
    expect(
      computeNemhandelIdentifierValue({
        countryCode: 'DK',
        currentValue: null,
        originValue: null,
        identifierType: '0184',
        cvr: '12345674',
      }),
    ).toBe('12345674');
  });

  test('non-CVR Danish values are kept and foreign values are cleared', () => {
    expect(
      computeNemhandelIdentifierValue({
        countryCode: 'DK',
        currentValue: '5798009811512',
        originValue: '5798009811512',
        identifierType: '0088',
        cvr: null,
      }),
    ).toBe('5798009811512');
    expect(
      computeNemhandelIdentifierValue({
        countryCode: 'BE',
        currentValue: '5798009811512',
        originValue: '5798009811512',
        identifierType: '0088',
        cvr: null,
      }),
    ).toBe('');
  });

  test('response support needs a valid endpoint advertising ApplicationResponse', () => {
    expect(
      computeNemhandelResponseSupport({
        verificationState: 'valid',
        supportedDocuments: [APPLICATION_RESPONSE_CUSTOMISATION_ID],
      }),
    ).toBe(true);
    expect(
      computeNemhandelResponseSupport({ verificationState: 'valid', supportedDocuments: [] }),
    ).toBe(false);
    expect(
      computeNemhandelResponseSupport({ verificationState: 'valid', supportedDocuments: null }),
    ).toBe(false);
    expect(
      computeNemhandelResponseSupport({
        verificationState: 'not_valid',
        supportedDocuments: [APPLICATION_RESPONSE_CUSTOMISATION_ID],
      }),
    ).toBe(false);
  });

  test('using Nemhandel needs an EDI user and OIOUBL 2.1', () => {
    expect(computeIsUsingNemhandel({ hasNemhandelUser: true, invoiceEdiFormat: 'oioubl_21' })).toBe(
      true,
    );
    expect(
      computeIsUsingNemhandel({ hasNemhandelUser: false, invoiceEdiFormat: 'oioubl_21' }),
    ).toBe(false);
    expect(computeIsUsingNemhandel({ hasNemhandelUser: true, invoiceEdiFormat: 'ubl_bis3' })).toBe(
      false,
    );
  });

  test('Nemhandel only carries OIOUBL 2.1', () => {
    expect(
      nemhandelSendFormatError({ invoiceEdiFormat: 'ubl_bis3', invoiceSendingMethod: 'nemhandel' }),
    ).toBe('On Nemhandel, only OIOUBL 2.1 is supported.');
    expect(
      nemhandelSendFormatError({
        invoiceEdiFormat: 'oioubl_21',
        invoiceSendingMethod: 'nemhandel',
      }),
    ).toBeNull();
    expect(
      nemhandelSendFormatError({ invoiceEdiFormat: 'ubl_bis3', invoiceSendingMethod: 'email' }),
    ).toBeNull();
  });

  test('participant identification is the lowercased type:value', () => {
    expect(nemhandelEdiIdentification('0184', '12345674')).toBe('0184:12345674');
    expect(nemhandelEdiIdentification('0088', 'ABC')).toBe('0088:abc');
  });

  test('the selections match res_partner.py and res_company.py', () => {
    expect(NEMHANDEL_IDENTIFIER_TYPES).toEqual([
      { value: '0088', label: 'EAN/GLN' },
      { value: '0184', label: 'CVR' },
      { value: '9918', label: 'IBAN' },
      { value: '0198', label: 'SE' },
    ]);
    expect(NEMHANDEL_PROXY_STATES.map((s) => s.value)).toEqual([
      'not_registered',
      'in_verification',
      'receiver',
      'rejected',
    ]);
  });
});
