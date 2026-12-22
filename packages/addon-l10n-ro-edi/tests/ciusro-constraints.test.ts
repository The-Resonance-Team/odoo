import { describe, expect, test } from 'bun:test';

import { SECTOR_RO_CODES, getCiusroInvoiceConstraints } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_ro_edi/models/account_edi_xml_ubl_ciusro.py:193-235.

describe('invoice constraints (account_edi_xml_ubl_ciusro.py:193-235)', () => {
  const full = {
    displayName: 'Partner',
    city: 'SECTOR3',
    street: 'Street 1',
    stateCode: 'B',
    countryCode: 'RO',
    vat: 'RO1234567897',
  };

  test('a complete Romanian pair has no RO constraint', () => {
    expect(getCiusroInvoiceConstraints({ supplier: full, customer: full })).toEqual({});
  });

  test('the supplier needs a VAT or RO_EN', () => {
    const constraints = getCiusroInvoiceConstraints({
      supplier: { ...full, vat: null },
      customer: full,
    });
    expect(constraints.ciusro_supplier_tax_identifier_required).toBe(
      "The following partner doesn't have a VAT nor any other Peppol-routable identifier: Partner. At least one of them is required. ",
    );
    expect(
      getCiusroInvoiceConstraints({
        supplier: { ...full, vat: null, additionalIdentifiers: { RO_EN: '1234567897' } },
        customer: full,
      }),
    ).toEqual({});
  });

  test('city, street and state are required on both parties', () => {
    const empty = { displayName: 'Empty', vat: 'RO1' };
    const constraints = getCiusroInvoiceConstraints({ supplier: empty, customer: empty });
    expect(Object.keys(constraints).sort()).toEqual([
      'ciusro_customer_city_required',
      'ciusro_customer_state_id_required',
      'ciusro_customer_street_required',
      'ciusro_supplier_city_required',
      'ciusro_supplier_state_id_required',
      'ciusro_supplier_street_required',
    ]);
    expect(constraints.ciusro_supplier_city_required).toBe(
      "The field 'City' is required on Empty.",
    );
  });

  test('a Bucharest city must be SECTOR1-6', () => {
    const constraints = getCiusroInvoiceConstraints({
      supplier: { ...full, city: 'Bucharest' },
      customer: full,
    });
    expect(constraints.ciusro_supplier_invalid_city_name).toBe(
      "The following partner's city name is invalid: Partner. If partner's state is București, the city name must be 'SECTORX', where X is a number between 1-6.",
    );
    expect(
      getCiusroInvoiceConstraints({ supplier: { ...full, city: 'Sector 6' }, customer: full }),
    ).toEqual({});
    expect(SECTOR_RO_CODES).toHaveLength(6);
  });

  test('the invalid-city rule only applies to Romania', () => {
    expect(
      getCiusroInvoiceConstraints({
        supplier: full,
        customer: { ...full, countryCode: 'SA', city: 'Bucharest' },
      }),
    ).toEqual({});
  });

  test('base constraints are merged and RO ones win', () => {
    expect(
      getCiusroInvoiceConstraints(
        { supplier: full, customer: full },
        { ubl20_supplier_name_required: 'base' },
      ),
    ).toEqual({ ubl20_supplier_name_required: 'base' });
  });
});
