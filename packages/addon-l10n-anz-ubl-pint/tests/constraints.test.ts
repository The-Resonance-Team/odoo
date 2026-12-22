import { describe, expect, test } from 'bun:test';

import {
  ANZ_TAX_CATEGORIES,
  pintAnzExportInvoiceConstraints,
  type PintTaxSubtotalRef,
} from '@odoo/addon-l10n-anz-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py:100-153.

const GST_SUPPLIER = { countryCode: 'AU', eas: '0151', isGstRegistered: true };
const NON_GST_SUPPLIER = { countryCode: 'AU', eas: '0151', isGstRegistered: false };
const NZ_CUSTOMER = { countryCode: 'NZ', eas: '0088' };

function subtotal(code: string | null, amount: number | string): PintTaxSubtotalRef {
  return { taxCategoryCodes: [code], taxAmount: amount };
}

describe('PINT A-NZ export constraints', () => {
  test('the invoice.xml vector raises nothing', () => {
    expect(
      pintAnzExportInvoiceConstraints({
        taxSubtotals: [subtotal('S', 200)],
        supplier: GST_SUPPLIER,
        customer: NZ_CUSTOMER,
      }),
    ).toEqual({});
  });

  test('the five ANZ tax categories are the accepted set (:5)', () => {
    expect([...ANZ_TAX_CATEGORIES].sort()).toEqual(['E', 'G', 'O', 'S', 'Z']);
  });

  test('a tax category outside the ANZ set is an error (:104-108)', () => {
    const message =
      'You must set a tax category on each taxes of the invoice.\nValid categories are: S, E, Z, G, O';
    expect(
      pintAnzExportInvoiceConstraints({
        taxSubtotals: [subtotal('AE', 10)],
        supplier: GST_SUPPLIER,
        customer: NZ_CUSTOMER,
      })['anz_vat_category_required'],
    ).toBe(message);
    expect(
      pintAnzExportInvoiceConstraints({
        taxSubtotals: [subtotal(null, 10)],
        supplier: GST_SUPPLIER,
        customer: NZ_CUSTOMER,
      })['anz_vat_category_required'],
    ).toBe(message);
  });

  test('an O subtotal with a non-zero amount is an error for a GST supplier (:110-123)', () => {
    const constraints = pintAnzExportInvoiceConstraints({
      taxSubtotals: [subtotal('O', '10.00')],
      supplier: GST_SUPPLIER,
      customer: NZ_CUSTOMER,
    });
    expect(constraints['anz_tax_breakdown_amount']).toBe(
      "A tax category of type 'Not subject to tax' must have tax amount set to 0",
    );
    expect(constraints['anz_non_gst_supplier_tax_scope']).toBeUndefined();
  });

  test('the same O subtotal gets the remap explanation for a non-GST supplier (:124-135)', () => {
    const constraints = pintAnzExportInvoiceConstraints({
      taxSubtotals: [subtotal('O', 10)],
      supplier: NON_GST_SUPPLIER,
      customer: NZ_CUSTOMER,
    });
    expect(constraints['anz_non_gst_supplier_tax_scope']).toBe(
      "Suppliers not registered for GST cannot use taxes that are not zero-rated. Please ensure the tax category is set to 'O' (Services outside scope of tax) with a tax amount of 0.",
    );
    expect(constraints['anz_tax_breakdown_amount']).toBeUndefined();
  });

  test('an O subtotal is checked with 2-digit rounding (:117)', () => {
    const zero = pintAnzExportInvoiceConstraints({
      taxSubtotals: [subtotal('O', 0.004)],
      supplier: GST_SUPPLIER,
      customer: NZ_CUSTOMER,
    });
    expect(zero['anz_tax_breakdown_amount']).toBeUndefined();
    const nonzero = pintAnzExportInvoiceConstraints({
      taxSubtotals: [subtotal('O', 0.005)],
      supplier: GST_SUPPLIER,
      customer: NZ_CUSTOMER,
    });
    expect(nonzero['anz_tax_breakdown_amount']).toBeDefined();
  });

  test('at most one O breakdown, and only for a GST supplier (:137-141)', () => {
    const subtotals = [subtotal('O', 0), subtotal('O', 0)];
    expect(
      pintAnzExportInvoiceConstraints({
        taxSubtotals: subtotals,
        supplier: GST_SUPPLIER,
        customer: NZ_CUSTOMER,
      })['anz_duplicate_tax_breakdown'],
    ).toBe(
      "A tax breakdown of type 'Not subject to tax' should appear at most once in the tax breakdown",
    );
    expect(
      pintAnzExportInvoiceConstraints({
        taxSubtotals: subtotals,
        supplier: NON_GST_SUPPLIER,
        customer: NZ_CUSTOMER,
      })['anz_duplicate_tax_breakdown'],
    ).toBeUndefined();
  });

  test('AU needs EAS 0151 and NZ needs EAS 0088 (:143-151)', () => {
    expect(
      pintAnzExportInvoiceConstraints({
        taxSubtotals: [],
        supplier: { ...GST_SUPPLIER, eas: '0088' },
        customer: { ...NZ_CUSTOMER, eas: undefined },
      }),
    ).toEqual({
      au_supplier_eas_0151:
        'The Peppol EAS must be set to ABN (0151) if the partner country is Australia.',
      nz_customer_eas_0088:
        'The Peppol EAS must be set to EAN (0088) if the partner country is New Zealand.',
    });
    expect(
      pintAnzExportInvoiceConstraints({
        taxSubtotals: [],
        supplier: { countryCode: 'FR', isGstRegistered: true },
        customer: { countryCode: 'FR' },
      }),
    ).toEqual({});
  });

  test('the parent constraints are kept', () => {
    expect(
      pintAnzExportInvoiceConstraints({
        baseConstraints: { tax_on_line: 'Each invoice line should have at least one tax.' },
        taxSubtotals: [],
        supplier: GST_SUPPLIER,
        customer: NZ_CUSTOMER,
      }),
    ).toEqual({ tax_on_line: 'Each invoice line should have at least one tax.' });
  });
});
