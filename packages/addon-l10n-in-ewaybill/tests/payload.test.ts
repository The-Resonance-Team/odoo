import { describe, expect, test } from 'bun:test';

import {
  ewaybillGenerateDirectJson,
  getTransactionType,
  prepareEwaybillBaseJsonPayload,
  prepareEwaybillTransportationJsonPayload,
  type EwaybillBaseInput,
  type EwaybillTaxDetails,
  type EwaybillType,
} from '@odoo/addon-l10n-in-ewaybill';

import {
  companyPartner,
  customerPartner,
  makeLine,
  makePartner,
  makeTaxDetail,
  makeTaxDetails,
} from './fixtures';

const taxInvoiceSupply: EwaybillType = { code: 'INV', subType: 'Supply', subTypeCode: '1' };

function baseInput(overrides: Partial<EwaybillBaseInput> = {}): EwaybillBaseInput {
  return {
    supplyType: 'O',
    type: taxInvoiceSupply,
    distance: 20,
    documentNumber: 'INV/18-19/0001',
    documentDate: '2019-01-01 00:00:00',
    partnerBillFrom: companyPartner,
    partnerBillTo: customerPartner,
    partnerShipFrom: companyPartner,
    partnerShipTo: customerPartner,
    gstTreatment: 'regular',
    ...overrides,
  };
}

/**
 * The tax details of the Odoo test invoice: two lines, taxable 900 each, one
 * at CGST/SGST 2.5% and one at 6% plus 5% cess, and a cess non-advalorem of
 * 1.59. `_l10n_in_prepare_tax_details` is a gap of this port, so these values
 * are transcribed from the expected JSON of test_ewaybill_json.py rather than
 * produced by a tax engine.
 */
const odooTestInvoiceTaxDetails: EwaybillTaxDetails = {
  baseAmount: 1800,
  taxAmount: 199.59,
  taxDetails: makeTaxDetails([
    makeTaxDetail({ rate: 2.5, lineCode: 'cgst', taxAmount: 76.5 }),
    makeTaxDetail({ rate: 2.5, lineCode: 'sgst', taxAmount: 76.5 }),
    makeTaxDetail({ rate: 5, lineCode: 'cess', taxAmount: 45 }),
    makeTaxDetail({ lineCode: 'cess_non_advol', taxAmount: 1.59 }),
  ]),
  taxDetailsPerRecord: new Map([
    [
      makeLine({ name: '' }),
      makeTaxDetails([
        makeTaxDetail({ rate: 2.5, lineCode: 'cgst', taxAmount: 22.5 }),
        makeTaxDetail({ rate: 2.5, lineCode: 'sgst', taxAmount: 22.5 }),
      ]),
    ],
    [
      makeLine({ productName: 'product_with_cess', name: '', hsnCode: '333333' }),
      makeTaxDetails([
        makeTaxDetail({ rate: 6, lineCode: 'cgst', taxAmount: 54 }),
        makeTaxDetail({ rate: 6, lineCode: 'sgst', taxAmount: 54 }),
        makeTaxDetail({ rate: 5, lineCode: 'cess', taxAmount: 45 }),
      ]),
    ],
  ]),
};

describe('e-waybill payload', () => {
  test('reproduces the Odoo test_edi_json payload', () => {
    const payload = ewaybillGenerateDirectJson({
      base: baseInput(),
      transportation: {
        transporter: null,
        mode: '1',
        transportationDocNo: null,
        transportationDocDate: null,
        vehicleNo: 'GJ11AA1234',
        vehicleType: 'R',
      },
      tax: {
        taxDetails: odooTestInvoiceTaxDetails,
        roundingBalances: [],
        isInbound: false,
        gstTreatment: 'regular',
        shipToCountryCode: 'IN',
      },
    });
    expect(payload).toEqual({
      supplyType: 'O',
      subSupplyType: '1',
      docType: 'INV',
      transactionType: 1,
      transDistance: '20',
      docNo: 'INV/18-19/0001',
      docDate: '01/01/2019',
      fromGstin: '24AAGCC7144L6ZE',
      toGstin: '24ABCPM8965E1ZE',
      fromTrdName: 'Default Company',
      toTrdName: 'Partner Intra State',
      fromStateCode: 24,
      toStateCode: 24,
      fromAddr1: 'Khodiyar Chowk',
      toAddr1: 'Karansinhji Rd',
      fromAddr2: 'Sala Number 3',
      toAddr2: 'Karanpara',
      fromPlace: 'Amreli',
      toPlace: 'Rajkot',
      fromPincode: 365220,
      toPincode: 360001,
      actToStateCode: 24,
      actFromStateCode: 24,
      transMode: '1',
      vehicleNo: 'GJ11AA1234',
      vehicleType: 'R',
      itemList: [
        {
          productName: 'product_a',
          hsnCode: '111111',
          productDesc: '',
          quantity: 1,
          qtyUnit: 'UNT',
          taxableAmount: 900,
          cgstRate: 2.5,
          sgstRate: 2.5,
        },
        {
          productName: 'product_with_cess',
          hsnCode: '333333',
          productDesc: '',
          quantity: 1,
          qtyUnit: 'UNT',
          taxableAmount: 900,
          cgstRate: 6,
          sgstRate: 6,
          cessRate: 5,
        },
      ],
      totalValue: 1800,
      cgstValue: 76.5,
      sgstValue: 76.5,
      igstValue: 0,
      cessValue: 45,
      cessNonAdvolValue: 1.59,
      otherValue: 0,
      totInvValue: 1999.59,
    });
  });

  test('export to an overseas partner: toGstin URP, toStateCode 99, actToStateCode 97', () => {
    const foreignPartner = makePartner({
      id: 3,
      name: 'Foreign Partner',
      displayName: 'Foreign Partner',
      vat: null,
      countryCode: 'US',
      state: { name: 'Ohio', tin: null },
      street: '351 Horner Chapel Rd',
      street2: '',
      city: 'Peebles',
      zip: '45654',
      commercialPartnerVat: null,
      commercialPartnerName: 'Foreign Partner',
    });
    const payload = prepareEwaybillBaseJsonPayload(
      baseInput({
        type: { code: 'INV', subType: 'Export', subTypeCode: '3' },
        documentNumber: null,
        partnerBillTo: foreignPartner,
        partnerShipTo: foreignPartner,
      }),
    );
    expect(payload.toGstin).toBe('URP');
    expect(payload.toStateCode).toBe(99);
    expect(payload.actToStateCode).toBe(97);
    expect(payload.toPincode).toBe(999999);
    expect(payload.fromStateCode).toBe(24);
    expect(payload.actFromStateCode).toBe(24);
    expect(payload.docNo).toBeNull();
  });

  test('SEZ ship-to keeps state code 99 but the actual state code from the TIN', () => {
    const sezPartner = makePartner({
      id: 4,
      name: 'SEZ Partner',
      displayName: 'SEZ Partner',
      countryCode: 'IN',
      state: { name: 'Gujarat', tin: '24' },
      gstTreatment: 'special_economic_zone',
      zip: '500002',
    });
    const payload = prepareEwaybillBaseJsonPayload(
      baseInput({
        type: { code: 'INV', subType: 'Export', subTypeCode: '3' },
        partnerBillTo: sezPartner,
        partnerShipTo: sezPartner,
        gstTreatment: 'special_economic_zone',
      }),
    );
    expect(payload.toStateCode).toBe(99);
    expect(payload.actToStateCode).toBe(24);
  });

  test('import clears fromGstin to URP', () => {
    const payload = prepareEwaybillBaseJsonPayload(
      baseInput({ supplyType: 'I', type: { code: 'BOE', subType: 'Import', subTypeCode: '2' } }),
    );
    expect(payload.fromGstin).toBe('URP');
    expect(payload.supplyType).toBe('I');
  });

  test('getTransactionType distinguishes the four bill/ship combinations', () => {
    const from = makePartner({ id: 1 });
    const dispatch = makePartner({ id: 2 });
    const to = makePartner({ id: 3 });
    const shipTo = makePartner({ id: 4 });
    expect(getTransactionType(from, from, to, to)).toBe(1);
    expect(getTransactionType(from, from, to, shipTo)).toBe(2);
    expect(getTransactionType(from, dispatch, to, to)).toBe(3);
    expect(getTransactionType(from, dispatch, to, shipTo)).toBe(4);
  });

  test('transportation payload keeps only non-empty values in Odoo order', () => {
    const payload = prepareEwaybillTransportationJsonPayload({
      transporter: { vat: null, name: 'Transporter' },
      mode: '2',
      transportationDocNo: '123456789',
      transportationDocDate: '2024-04-26',
      vehicleNo: null,
      vehicleType: null,
    });
    expect(payload).toEqual({
      transporterName: 'Transporter',
      transMode: '2',
      transDocNo: '123456789',
      transDocDate: '26/04/2024',
    });
    expect(Object.keys(payload)).toEqual([
      'transporterName',
      'transMode',
      'transDocNo',
      'transDocDate',
    ]);
  });
});
