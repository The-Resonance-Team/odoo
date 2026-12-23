import { describe, expect, test } from 'bun:test';

import { getGrossWeight } from '../index';
import { base, company, customer, move, shippingPartner, template } from './template-fixtures';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:830-960 and the
// expected XML in l10n_ro_edi_stock/tests/test_files/*.xml.

describe('template data: delivery (test_send_and_amend_etransport_1.xml)', () => {
  test('the whole payload matches the Odoo expected XML values', () => {
    expect(template()).toEqual({
      data: {
        send_type: 'send',
        codDeclarant: '9000123456789',
        refDeclarant: 'company_1_data picking',
        notificare: {
          codTipOperatiune: '30',
          bunuriTransportate: [
            {
              codScopOperatiune: '705',
              codTarifar: '00000000',
              denumireMarfa: 'product_a',
              cantitate: 10,
              codUnitateMasura: 'C62',
              greutateNeta: 10,
              greutateBruta: 10,
              valoareLeiFaraTva: 800,
            },
          ],
          partenerComercial: { codTara: 'RO', denumire: 'RO Customer', cod: '1234567897' },
          dateTransport: {
            nrVehicul: 'BN18CTL',
            nrRemorca1: null,
            nrRemorca2: null,
            codTaraOrgTransport: 'RO',
            codOrgTransport: '8001011234567',
            denumireOrgTransport: 'RO Shipping Partner',
            dataTransport: '2025-01-14',
          },
          locStartTraseuRutier: {
            location_type: 'location',
            locatie: {
              codJudet: '7',
              denumireLocalitate: 'Botosani',
              denumireStrada: 'Calea Nationala 85',
              codPostal: '710052',
              alteInfo: false,
            },
          },
          locFinalTraseuRutier: {
            location_type: 'location',
            locatie: {
              codJudet: '8',
              denumireLocalitate: 'Bran',
              denumireStrada: 'Strada General Traian Moșoiu 24',
              codPostal: '507025',
              alteInfo: false,
            },
          },
          documenteTransport: {
            tipDocument: '30',
            dataDocument: '2025-01-14',
            numarDocument: 'company_1_data picking',
            observatii: false,
          },
        },
      },
    });
  });

  test('an amend adds the UIT and the changed values (…_2.xml)', () => {
    const result = template({
      sendType: 'amend',
      documentUit: 'A0002',
      vehicleNumber: 'BM19CTK',
      remarks: 'some remarks',
    });
    expect(result.data.notificare.uit).toBe('A0002');
    expect(result.data.notificare.dateTransport.nrVehicul).toBe('BM19CTK');
    expect(result.data.notificare.documenteTransport.observatii).toBe('some remarks');
  });
});

describe('template data: receipt and export', () => {
  test('a receipt can start at a border crossing point (test_intra_community_purchase_1.xml)', () => {
    const result = template({
      name: 'receipt_picking',
      pickingType: { code: 'incoming', warehousePartner: company },
      operationType: '10',
      operationScope: '201',
      trailer1Number: 'B865MHO',
      startLocType: 'bcp',
      startBcp: '3',
    });
    expect(result.data.notificare.locStartTraseuRutier).toEqual({
      location_type: 'bcp',
      codPtf: '3',
    });
    expect(result.data.notificare.locFinalTraseuRutier.locatie).toEqual({
      codJudet: '7',
      denumireLocalitate: 'Botosani',
      denumireStrada: 'Calea Nationala 85',
      codPostal: '710052',
      alteInfo: false,
    });
    expect(result.data.notificare.dateTransport.nrRemorca1).toBe('B865MHO');
    expect(result.data.notificare.dateTransport.nrRemorca2).toBeNull();
  });

  test('an export can end at a customs office (test_export_1.xml)', () => {
    const result = template({
      operationType: '50',
      operationScope: '9999',
      trailer1Number: 'B865MHO',
      trailer2Number: 'AB12AAA',
      endLocType: 'customs',
      endCustomsOffice: '112901',
    });
    expect(result.data.notificare.locFinalTraseuRutier).toEqual({
      location_type: 'customs',
      codBirouVamal: '112901',
    });
    expect(result.data.notificare.dateTransport.nrRemorca2).toBe('AB12AAA');
    expect(result.data.notificare.locStartTraseuRutier.locatie?.codJudet).toBe('7');
  });

  test('the fixture uses the Odoo test partners', () => {
    expect(base.partner).toBe(customer);
    expect(base.transportPartner).toBe(shippingPartner);
    expect(company.vat).toBe('9000123456789');
  });
});

describe('template data: weights', () => {
  test('gross weight adds the result packages of the move lines', () => {
    const withPackages = move({
      weight: 10,
      moveLines: [
        { resultPackage: { shippingWeight: 2.5 } },
        {},
        { resultPackage: { shippingWeight: 1.25 } },
      ],
    });
    expect(getGrossWeight(withPackages)).toBe(13.75);
    const result = template({ moves: [withPackages] });
    expect(result.data.notificare.bunuriTransportate[0]!.greutateNeta).toBe(10);
    expect(result.data.notificare.bunuriTransportate[0]!.greutateBruta).toBe(13.75);
  });
});
