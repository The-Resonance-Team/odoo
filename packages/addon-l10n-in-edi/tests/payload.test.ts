import { describe, expect, test } from 'bun:test';

import { generateInvoiceJson } from '@odoo/addon-l10n-in-edi';

import { expectedTaxableInvoice } from './expected';
import { taxableInvoiceInput } from './fixtures';

// Ported from odoo-old/addons/l10n_in_edi/tests/test_edi_json.py
// (Odoo 20 @ 67611077d3ee). Odoo builds the invoices through the ORM; the
// rewrite feeds the pure builder the field values Odoo computed.
describe('generateInvoiceJson: taxable invoice', () => {
  test('matches the Odoo payload (test file:155-207)', () => {
    expect(generateInvoiceJson(taxableInvoiceInput())).toEqual(expectedTaxableInvoice);
  });

  test('credit note only changes DocDtls (test file:210-220)', () => {
    const expected = structuredClone(expectedTaxableInvoice);
    expected.DocDtls = { Typ: 'CRN', No: 'RINV/23-24/0001', Dt: '25/12/2023' };
    expect(generateInvoiceJson(taxableInvoiceInput({ isCreditNote: true }))).toEqual(expected);
  });

  test('price adjustment zeroes quantity and unit price (test file:223-236)', () => {
    const expected = structuredClone(expectedTaxableInvoice);
    expected.DocDtls = { Typ: 'CRN', No: 'RINV/23-24/0002', Dt: '25/12/2023' };
    expected.ItemList = expected.ItemList.map((item) => ({ ...item, Qty: 0.0, UnitPrice: 0.0 }));
    const input = taxableInvoiceInput({ isCreditNote: true, adjustmentType: 'price_adjustment' });
    expect(
      generateInvoiceJson({ ...input, move: { ...input.move, name: 'RINV/23-24/0002' } }),
    ).toEqual(expected);
  });
});
