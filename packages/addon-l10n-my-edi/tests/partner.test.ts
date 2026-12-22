import { describe, expect, test } from 'bun:test';

import {
  commercialFields,
  displayTinWarning,
  frontendWritableFields,
  getTinForMyinvois,
  hasTooManySstNumbers,
  identificationNumberPlaceholder,
  industrialClassificationOrDefault,
  industryClassificationDisplayName,
  partyIdentificationIds,
  tinValidationError,
  tinValidationStateFromProxy,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/res_partner.py and
// account_edi_xml_ubl_my.py (Odoo 20 @ 67611077d3ee). Odoo runs these through
// recordsets; the rewrite passes the same field values as plain objects.

describe('TIN helpers (res_partner.py:130-146)', () => {
  test('the Malaysian TIN wins over the VAT', () => {
    expect(getTinForMyinvois({ malaysianTin: 'C2584563200', vat: 'FOREIGN-VAT' })).toBe(
      'C2584563200',
    );
    expect(getTinForMyinvois({ malaysianTin: null, vat: 'C2584563200' })).toBe('C2584563200');
    expect(getTinForMyinvois({})).toBeNull();
  });

  test('the identification number placeholder depends on the type', () => {
    expect(identificationNumberPlaceholder('NRIC')).toBe('830503114923');
    expect(identificationNumberPlaceholder('BRN')).toBe('202201234565');
    expect(identificationNumberPlaceholder('PASSPORT')).toBe('A00000000');
    expect(identificationNumberPlaceholder('ARMY')).toBe('830805134983');
    expect(identificationNumberPlaceholder(null)).toBe('N/A');
    expect(identificationNumberPlaceholder('OTHER')).toBe('N/A');
  });

  test('the TIN warning requires a MyInvois proxy and an identification number', () => {
    expect(
      displayTinWarning({ proxyType: 'l10n_my_edi', identificationNumber: '202001234567' }),
    ).toBe(true);
    expect(displayTinWarning({ proxyType: 'l10n_my_edi', identificationNumber: null })).toBe(false);
    expect(displayTinWarning({ proxyType: 'other', identificationNumber: '202001234567' })).toBe(
      false,
    );
  });

  test('commercial and frontend-writable fields', () => {
    expect(commercialFields()).toEqual([
      'l10n_my_identification_type',
      'l10n_my_identification_number',
      'l10n_my_edi_industrial_classification',
      'l10n_my_edi_malaysian_tin',
    ]);
    expect([...frontendWritableFields()].sort()).toEqual([
      'l10n_my_edi_industrial_classification',
      'l10n_my_identification_number',
      'l10n_my_identification_type',
    ]);
  });

  test('the TIN validation guards', () => {
    expect(
      tinValidationError({
        tin: 'C1',
        identificationType: null,
        identificationNumber: '1',
        hasProxyUser: true,
      }),
    ).toBe('In order to validate the TIN, you must provide the Identification type and number.');
    expect(
      tinValidationError({
        tin: 'C1',
        identificationType: 'BRN',
        identificationNumber: '1',
        hasProxyUser: false,
      }),
    ).toBe('Please register for the E-Invoicing service in the settings first.');
    expect(
      tinValidationError({
        tin: 'C1',
        identificationType: 'BRN',
        identificationNumber: '1',
        hasProxyUser: true,
      }),
    ).toBeNull();
  });

  test('the proxy answer maps to the validation state', () => {
    expect(tinValidationStateFromProxy(true)).toBe('valid');
    expect(tinValidationStateFromProxy(false)).toBe('invalid');
    expect(tinValidationStateFromProxy(undefined)).toBe('invalid');
  });
});

describe('industry classification display name (l10n_my_edi_industry_classification.py:25-30)', () => {
  test('code and name are joined', () => {
    expect(industryClassificationDisplayName({ code: '01111', name: 'Growing of maize' })).toBe(
      '01111 Growing of maize',
    );
  });
});

describe('party identification ids (account_edi_xml_ubl_my.py:257-308)', () => {
  test('TIN, identification number, SST and TTX for a supplier', () => {
    expect(
      partyIdentificationIds({
        role: 'supplier',
        documentTypeCode: '01',
        tin: 'C2584563200',
        identificationType: 'BRN',
        identificationNumber: '202001234567',
        sstRegistrationNumber: 'A01-2345-67891012',
        ttxRegistrationNumber: '123-4567-89012345',
      }),
    ).toEqual([
      { value: 'C2584563200', schemeId: 'TIN' },
      { value: '202001234567', schemeId: 'BRN' },
      { value: 'A01-2345-67891012', schemeId: 'SST' },
      { value: '123-4567-89012345', schemeId: 'TTX' },
    ]);
  });

  test('the customer does not get the TTX number', () => {
    expect(
      partyIdentificationIds({
        role: 'customer',
        documentTypeCode: '01',
        tin: 'C2584563201',
        identificationType: 'BRN',
        identificationNumber: '202001234568',
        ttxRegistrationNumber: '123-4567-89012345',
      }),
    ).toEqual([
      { value: 'C2584563201', schemeId: 'TIN' },
      { value: '202001234568', schemeId: 'BRN' },
    ]);
  });

  test('a regular invoice customer generic TIN becomes EI00000000020', () => {
    expect(
      partyIdentificationIds({ role: 'customer', documentTypeCode: '01', tin: 'EI00000000030' })[0],
    ).toEqual({ value: 'EI00000000020', schemeId: 'TIN' });
  });

  test('a self-billed supplier generic TIN becomes EI00000000030', () => {
    expect(
      partyIdentificationIds({ role: 'supplier', documentTypeCode: '11', tin: 'EI00000000020' })[0],
    ).toEqual({ value: 'EI00000000030', schemeId: 'TIN' });
  });

  test('the swap only applies to the matching role and code family', () => {
    expect(
      partyIdentificationIds({ role: 'supplier', documentTypeCode: '01', tin: 'EI00000000020' })[0]
        .value,
    ).toBe('EI00000000020');
    expect(
      partyIdentificationIds({ role: 'customer', documentTypeCode: '11', tin: 'EI00000000030' })[0]
        .value,
    ).toBe('EI00000000030');
  });

  test('without identification type or number only the TIN is present', () => {
    expect(
      partyIdentificationIds({
        role: 'customer',
        documentTypeCode: '01',
        tin: 'C1',
        identificationType: 'BRN',
        identificationNumber: null,
      }),
    ).toEqual([{ value: 'C1', schemeId: 'TIN' }]);
  });
});

describe('SST count (account_edi_xml_ubl_my.py:600-602)', () => {
  test('at most two numbers separated by semicolons', () => {
    expect(hasTooManySstNumbers('A;B')).toBe(false);
    expect(hasTooManySstNumbers('A')).toBe(false);
    expect(hasTooManySstNumbers('A;B;C')).toBe(true);
    expect(hasTooManySstNumbers(null)).toBe(false);
  });
});

describe('industrial classification default (res_partner.py:92-97)', () => {
  test('an unset classification falls back to the default one', () => {
    expect(
      industrialClassificationOrDefault({ current: null, defaultClassification: 'class_00000' }),
    ).toBe('class_00000');
    expect(
      industrialClassificationOrDefault({
        current: 'class_01111',
        defaultClassification: 'class_00000',
      }),
    ).toBe('class_01111');
    expect(
      industrialClassificationOrDefault({ current: null, defaultClassification: null }),
    ).toBeNull();
  });
});
