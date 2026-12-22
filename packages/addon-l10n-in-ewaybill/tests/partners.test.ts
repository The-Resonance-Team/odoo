import { describe, expect, test } from 'bun:test';

import {
  checkGstTreatment,
  checkPartners,
  checkPincode,
  checkTransporter,
  getPartnerStateCode,
  validatePartner,
} from '@odoo/addon-l10n-in-ewaybill';

import { makePartner } from './fixtures';

describe('getPartnerStateCode', () => {
  test('reads the GST state code from state_id.l10n_in_tin', () => {
    expect(getPartnerStateCode(makePartner(), { gstTreatment: 'regular' })).toBe(24);
  });

  test('returns 99 for a non-Indian partner', () => {
    const foreign = makePartner({ countryCode: 'US', state: { name: 'Ohio', tin: '33' } });
    expect(getPartnerStateCode(foreign, { gstTreatment: 'regular' })).toBe(99);
  });

  test('returns 99 for the SEZ ship-to only', () => {
    const sez = makePartner({ gstTreatment: 'special_economic_zone' });
    expect(
      getPartnerStateCode(sez, { isToState: true, gstTreatment: 'special_economic_zone' }),
    ).toBe(99);
    expect(getPartnerStateCode(sez, { gstTreatment: 'special_economic_zone' })).toBe(24);
  });

  test('throws where Odoo int() would raise on a missing TIN', () => {
    const noTin = makePartner({ state: { name: 'Gujarat', tin: null } });
    expect(() => getPartnerStateCode(noTin, { gstTreatment: 'regular' })).toThrow(RangeError);
  });
});

describe('validatePartner', () => {
  test('accepts a complete Indian partner', () => {
    expect(validatePartner(makePartner())).toEqual([]);
  });

  test('requires the state and a six-digit zip for Indian partners', () => {
    const partner = makePartner({ displayName: 'Incomplete', state: null, zip: '123' });
    expect(validatePartner(partner)).toEqual([
      'Incomplete',
      '- State is required',
      '- Zip code required and should be 6 digits',
    ]);
  });

  test('reports a state without a TIN', () => {
    const partner = makePartner({ displayName: 'No TIN', state: { name: 'Gujarat', tin: '' } });
    expect(validatePartner(partner)).toEqual(['No TIN', '- TIN number not set in state Gujarat']);
  });

  test('requires a country when none is set', () => {
    const partner = makePartner({ displayName: 'No Country', countryCode: null });
    expect(validatePartner(partner)).toEqual(['No Country', '- Country is required']);
  });

  test('does not check the zip of a foreign partner', () => {
    const partner = makePartner({ countryCode: 'US', state: null, zip: null });
    expect(validatePartner(partner)).toEqual([]);
  });
});

describe('checkPartners', () => {
  test('validates each distinct partner once, in first-seen order', () => {
    const bad = makePartner({ id: 7, displayName: 'Bad', countryCode: null });
    expect(checkPartners([bad, makePartner({ id: 1 }), bad])).toEqual([
      'Bad',
      '- Country is required',
    ]);
  });
});

describe('checkTransporter', () => {
  const unregistered = makePartner({ id: 9, name: 'Transporter', vat: null });

  test('requires a valid GSTIN when the transport is not a road vehicle', () => {
    expect(
      checkTransporter({
        transporter: unregistered,
        mode: '2',
        vehicleNo: null,
        vehicleType: null,
      }),
    ).toEqual(['- Transporter Transporter does not have a valid GST Number']);
  });

  test('accepts an unregistered transporter for a road vehicle', () => {
    expect(
      checkTransporter({
        transporter: unregistered,
        mode: '1',
        vehicleNo: 'GJ11AA1234',
        vehicleType: 'R',
      }),
    ).toEqual([]);
  });

  test('rejects a regular vehicle for ship transport', () => {
    expect(
      checkTransporter({ transporter: null, mode: '4', vehicleNo: 'GJ11AA1234', vehicleType: 'R' }),
    ).toEqual(['- Vehicle type can not be regular when the transportation mode is ship']);
  });

  test('accepts a valid GSTIN', () => {
    expect(
      checkTransporter({
        transporter: makePartner(),
        mode: '2',
        vehicleNo: null,
        vehicleType: null,
      }),
    ).toEqual([]);
  });
});

describe('checkPincode', () => {
  test('requires a distance when dispatch and delivery pincodes match', () => {
    expect(checkPincode({ shipFromZip: '360001', shipToZip: '360001', distance: 0 })).toEqual([
      'Set a valid distance when the dispatch and delivery pincodes are the same.',
    ]);
    expect(checkPincode({ shipFromZip: '360001', shipToZip: '360001', distance: 20 })).toEqual([]);
    expect(checkPincode({ shipFromZip: '360001', shipToZip: '365220', distance: 0 })).toEqual([]);
  });
});

describe('checkGstTreatment', () => {
  test('requires a GST treatment on the billing partner', () => {
    expect(
      checkGstTreatment(makePartner({ displayName: 'No Treatment', gstTreatment: null })),
    ).toEqual(['Set GST Treatment for in No Treatment']);
    expect(checkGstTreatment(makePartner())).toEqual([]);
  });
});
