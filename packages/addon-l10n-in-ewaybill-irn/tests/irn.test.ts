import { describe, expect, test } from 'bun:test';

import {
  buildIrnEwaybillPayload,
  ewaybillRequestJson,
  isProcessThroughIrn,
  prepareIrnTransportationPayload,
  type IrnPartner,
} from '@odoo/addon-l10n-in-ewaybill-irn';

// Source: odoo-old/addons/l10n_in_ewaybill_irn (Odoo 20 @ 67611077d3ee).
// The payload vectors are transcribed from tests/test_ewaybill_irn.py.

const companyPartner: IrnPartner = { id: 1, name: 'company_partner' };
const partnerB: IrnPartner = {
  id: 2,
  name: 'partner_b',
  street: 'Sangeet Samrat Naushad Ali Rd',
  city: 'Mumbai',
  zip: '400052',
  stateTin: '27',
  countryCode: 'IN',
};
const foreignAddress: IrnPartner = {
  id: 3,
  name: 'Foreign Partner Port Address',
  street: 'Post Box No. 1 Mundra',
  city: 'Kutch',
  zip: '370421',
  stateTin: '24',
  countryCode: 'IN',
};

describe('isProcessThroughIrn', () => {
  const sentInvoice = { moveType: 'out_invoice', debitOriginId: null, ediStatus: 'sent' };

  test('a sent customer invoice is processed through IRN', () => {
    expect(isProcessThroughIrn(sentInvoice)).toBe(true);
  });

  test('a customer refund is not', () => {
    expect(isProcessThroughIrn({ ...sentInvoice, moveType: 'out_refund' })).toBe(false);
  });

  test('a move with a debit origin is not', () => {
    expect(isProcessThroughIrn({ ...sentInvoice, debitOriginId: 9 })).toBe(false);
  });

  test('an unsent E-invoice is not', () => {
    expect(isProcessThroughIrn({ ...sentInvoice, ediStatus: 'to_send' })).toBe(false);
    expect(isProcessThroughIrn({ ...sentInvoice, ediStatus: null })).toBe(false);
  });

  test('an empty move is not', () => {
    expect(isProcessThroughIrn(null)).toBe(false);
  });
});

describe('prepareIrnTransportationPayload', () => {
  test('keeps only truthy values and formats the document date', () => {
    expect(
      prepareIrnTransportationPayload({
        transporterVat: '24AAAAA0000A1Z5',
        transporterName: 'Transporter',
        mode: '2',
        transportationDocNo: 'DOC/1',
        transportationDocDate: new Date(Date.UTC(2025, 4, 25)),
        vehicleNo: '',
        vehicleType: null,
      }),
    ).toEqual({
      TransId: '24AAAAA0000A1Z5',
      TransName: 'Transporter',
      TransMode: '2',
      TransDocNo: 'DOC/1',
      TransDocDt: '25/05/2025',
    });
  });

  test('an empty transportation object is empty', () => {
    expect(prepareIrnTransportationPayload({})).toEqual({});
  });
});

describe('buildIrnEwaybillPayload', () => {
  test('ewaybill_a: road transport with vehicle', () => {
    expect(
      buildIrnEwaybillPayload({
        irn: '1234567890',
        distance: 20,
        transportation: { mode: '1', vehicleNo: 'GJ11AA1234', vehicleType: 'R' },
        partnerBillFrom: companyPartner,
        partnerShipFrom: companyPartner,
        partnerShipTo: companyPartner,
        gstTreatment: 'regular',
      }),
    ).toEqual({
      Irn: '1234567890',
      Distance: '20',
      TransMode: '1',
      VehNo: 'GJ11AA1234',
      VehType: 'R',
    });
  });

  test('ewaybill_b: overseas ship-to details without Nm', () => {
    expect(
      buildIrnEwaybillPayload({
        irn: '1234567890',
        distance: 20,
        transportation: { mode: '1', vehicleNo: 'GJ11AA1234', vehicleType: 'R' },
        partnerBillFrom: companyPartner,
        partnerShipFrom: companyPartner,
        partnerShipTo: foreignAddress,
        gstTreatment: 'overseas',
      }),
    ).toEqual({
      Irn: '1234567890',
      Distance: '20',
      TransMode: '1',
      VehNo: 'GJ11AA1234',
      VehType: 'R',
      ExpShipDtls: {
        Addr1: 'Post Box No. 1 Mundra',
        Loc: 'Kutch',
        Pin: 370421,
        Stcd: '24',
      },
    });
  });

  test('a different ship-from adds DispDtls with Nm', () => {
    expect(
      buildIrnEwaybillPayload({
        irn: '1234567890',
        distance: 20,
        transportation: { mode: '1', vehicleNo: 'GJ11AA1234', vehicleType: 'R' },
        partnerBillFrom: companyPartner,
        partnerShipFrom: partnerB,
        partnerShipTo: companyPartner,
        gstTreatment: 'regular',
      }),
    ).toEqual({
      Irn: '1234567890',
      Distance: '20',
      TransMode: '1',
      VehNo: 'GJ11AA1234',
      VehType: 'R',
      DispDtls: {
        Addr1: 'Sangeet Samrat Naushad Ali Rd',
        Loc: 'Mumbai',
        Pin: 400052,
        Stcd: '27',
        Nm: 'partner_b',
      },
    });
  });

  test('an unregistered transporter keeps only its name', () => {
    const transporter: IrnPartner = { id: 4, name: 'Atlas', vat: null };
    expect(
      buildIrnEwaybillPayload({
        irn: '1234567890',
        distance: 20,
        transportation: {
          transporterVat: transporter.vat,
          transporterName: transporter.name,
          mode: '1',
          vehicleNo: 'GJ11AA1234',
          vehicleType: 'R',
        },
        partnerBillFrom: companyPartner,
        partnerShipFrom: companyPartner,
        partnerShipTo: companyPartner,
        gstTreatment: 'regular',
      }),
    ).toEqual({
      Irn: '1234567890',
      Distance: '20',
      TransMode: '1',
      TransName: 'Atlas',
      VehNo: 'GJ11AA1234',
      VehType: 'R',
    });
  });

  test('a missing IRN stays as a null key', () => {
    expect(
      buildIrnEwaybillPayload({
        distance: 0,
        transportation: {},
        partnerBillFrom: null,
        partnerShipFrom: null,
        partnerShipTo: null,
        gstTreatment: null,
      }),
    ).toEqual({ Irn: null, Distance: '0' });
  });
});

describe('ewaybillRequestJson', () => {
  const input = {
    irn: '1234567890',
    distance: 20,
    transportation: { mode: '1' },
    partnerBillFrom: companyPartner,
    partnerShipFrom: companyPartner,
    partnerShipTo: companyPartner,
    gstTreatment: 'regular',
  };

  test('the IRN builder when processed through IRN', () => {
    expect(ewaybillRequestJson({ ...input, isProcessThroughIrn: true })).toEqual({
      source: 'irn',
      payload: { Irn: '1234567890', Distance: '20', TransMode: '1' },
    });
  });

  test('the direct builder otherwise', () => {
    expect(ewaybillRequestJson({ ...input, isProcessThroughIrn: false })).toEqual({
      source: 'direct',
    });
  });
});
