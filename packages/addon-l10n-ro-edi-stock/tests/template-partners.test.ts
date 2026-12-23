import { describe, expect, test } from 'bun:test';

import { base, company, customer, move, shippingPartner, template } from './template-fixtures';
import type { PartnerRef, TemplateInput } from '../index';

// Odoo 20 sources: l10n_ro_edi_stock/models/stock_picking.py:830-960 and the
// dropship expected XML in l10n_ro_edi_stock/tests/test_files/*.xml.

const roVendor: PartnerRef = {
  name: 'RO Vendor',
  vat: 'RO1234567897',
  countryCode: 'RO',
  stateCode: 'CJ',
  city: 'Cluj-Napoca',
  street: 'Strada Republicii 10',
  zip: '400001',
  isCompany: true,
};

const foreignVendor: PartnerRef = {
  name: 'Foreign Vendor',
  vat: 'DE123456788',
  countryCode: 'DE',
  isCompany: true,
};

const b2c: PartnerRef = {
  name: 'RO B2C Customer',
  countryCode: 'RO',
  stateCode: 'BV',
  city: 'Brasov',
  street: 'Strada Avram Iancu 5',
  zip: '500025',
};

const dropshipBase: TemplateInput = {
  ...base,
  pickingType: { code: 'dropship', warehousePartner: company },
  partner: b2c,
  moves: [move({ vendor: roVendor, partner: b2c })],
};

describe('template data: dropshipping', () => {
  test('a domestic vendor is the commercial partner (test_dropship_domestic_vendor_b2c_1.xml)', () => {
    const result = template(dropshipBase);
    expect(result.data.notificare.partenerComercial).toEqual({
      codTara: 'RO',
      denumire: 'RO Vendor',
      cod: '1234567897',
    });
    expect(result.data.notificare.locStartTraseuRutier.locatie).toEqual({
      codJudet: '12',
      denumireLocalitate: 'Cluj-Napoca',
      denumireStrada: 'Strada Republicii 10',
      codPostal: '400001',
      alteInfo: false,
    });
    expect(result.data.notificare.locFinalTraseuRutier.locatie?.codJudet).toBe('8');
  });

  test('a foreign vendor keeps its country and VAT (test_dropship_foreign_vendor_b2c_1.xml)', () => {
    const result = template({
      ...dropshipBase,
      operationType: '10',
      operationScope: '201',
      moves: [move({ vendor: foreignVendor, partner: b2c })],
      startLocType: 'bcp',
      startBcp: '3',
    });
    expect(result.data.notificare.partenerComercial).toEqual({
      codTara: 'DE',
      denumire: 'Foreign Vendor',
      cod: 'DE123456788',
    });
    expect(result.data.notificare.locStartTraseuRutier).toEqual({
      location_type: 'bcp',
      codPtf: '3',
    });
  });
});

describe('template data: misc values', () => {
  test('a national operation without VAT uses PF', () => {
    expect(
      template({ partner: { ...customer, vat: false } }).data.notificare.partenerComercial.cod,
    ).toBe('PF');
  });

  test('Greece uses its EU VAT prefix EL', () => {
    const result = template({
      transportPartner: { ...shippingPartner, countryCode: 'GR' },
      partner: { ...customer, countryCode: 'GR' },
      startLocType: 'bcp',
      endLocType: 'bcp',
    });
    expect(result.data.notificare.dateTransport.codTaraOrgTransport).toBe('EL');
    expect(result.data.notificare.partenerComercial.codTara).toBe('EL');
  });

  test('the RO prefix is stripped from every VAT occurrence', () => {
    const result = template({
      company: { ...company, vat: 'RO12RO3' },
      transportPartner: { ...shippingPartner, vat: 'ro8001011234567' },
    });
    expect(result.data.codDeclarant).toBe('123');
    expect(result.data.notificare.dateTransport.codOrgTransport).toBe('8001011234567');
  });

  test('rounds quantities, weights and prices to two digits', () => {
    const result = template({
      moves: [
        move({
          productQty: 2.675,
          weight: 1.005,
          product: { name: 'product_a', standardPrice: 1.005, intrastatCode: '12345678' },
        }),
      ],
    });
    const line = result.data.notificare.bunuriTransportate[0]!;
    expect(line.cantitate).toBe(2.68);
    expect(line.greutateNeta).toBe(1.01);
    expect(line.valoareLeiFaraTva).toBe(1.01);
    expect(line.codTarifar).toBe('12345678');
  });
});
