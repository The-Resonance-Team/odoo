import { describe, expect, test } from 'bun:test';

import {
  pintMyPartyTaxSchemeNodes,
  pintMySupplierTaxSchemeNode,
} from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:68-95.
// Values from tests/expected_xmls/invoice_no_taxes.xml (SST unset, VAT C2584563200)
// and invoice_with_sst.xml (SST A01-2345-67891012 / A01-2345-67891013).

describe('PINT MY party tax scheme', () => {
  test('a MY partner with an SST number gets a NOT_EU_VAT scheme', () => {
    expect(
      pintMyPartyTaxSchemeNodes({
        countryCode: 'MY',
        sstRegistrationNumber: 'A01-2345-67891013',
      }),
    ).toEqual([
      {
        'cbc:CompanyID': { _text: 'A01-2345-67891013' },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'NOT_EU_VAT' } },
      },
    ]);
  });

  test('without SST the company id is NA (invoice_no_taxes.xml)', () => {
    expect(pintMyPartyTaxSchemeNodes({ countryCode: 'MY' })).toEqual([
      {
        'cbc:CompanyID': { _text: 'NA' },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'NOT_EU_VAT' } },
      },
    ]);
  });

  test('another country leaves the parent party nodes untouched', () => {
    expect(
      pintMyPartyTaxSchemeNodes({ countryCode: 'FR', sstRegistrationNumber: 'X' }),
    ).toBeUndefined();
  });

  test('a MY supplier appends its VAT under the GST scheme', () => {
    expect(pintMySupplierTaxSchemeNode({ countryCode: 'MY', vat: 'C2584563200' })).toEqual({
      'cbc:CompanyID': { _text: 'C2584563200' },
      'cac:TaxScheme': { 'cbc:ID': { _text: 'GST' } },
    });
  });

  test('a MY supplier without VAT appends NA', () => {
    expect(pintMySupplierTaxSchemeNode({ countryCode: 'MY' })).toEqual({
      'cbc:CompanyID': { _text: 'NA' },
      'cac:TaxScheme': { 'cbc:ID': { _text: 'GST' } },
    });
  });

  test('a non-MY supplier appends nothing', () => {
    expect(pintMySupplierTaxSchemeNode({ countryCode: 'NZ', vat: '49098576' })).toBeUndefined();
  });
});
