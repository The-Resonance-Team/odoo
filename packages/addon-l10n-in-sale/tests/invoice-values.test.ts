// Odoo 20 source: l10n_in_sale/models/sale_order.py:75-79 and
// l10n_in_sale/wizard/sale_make_invoice_advance.py:10-14.
import { describe, expect, test } from 'bun:test';

import { prepareAdvanceInvoiceValues, prepareSaleInvoiceValues } from '../index';

describe('prepareSaleInvoiceValues (_prepare_invoice, sale_order.py:75-79)', () => {
  test('an Indian order carries the reseller id', () => {
    expect(prepareSaleInvoiceValues('IN', 7)).toEqual({ l10n_in_reseller_partner_id: 7 });
  });

  test('an Indian order without a reseller writes Odoo False (null)', () => {
    expect(prepareSaleInvoiceValues('IN', null)).toEqual({ l10n_in_reseller_partner_id: null });
  });

  test('a non-Indian order adds nothing', () => {
    expect(prepareSaleInvoiceValues('US', 7)).toEqual({});
    expect(prepareSaleInvoiceValues(null, 7)).toEqual({});
  });
});

describe('prepareAdvanceInvoiceValues (wizard, sale_make_invoice_advance.py:10-14)', () => {
  test('a reseller is added when set', () => {
    expect(prepareAdvanceInvoiceValues(7)).toEqual({ l10n_in_reseller_partner_id: 7 });
  });

  test('no reseller adds nothing, unlike the regular invoice', () => {
    expect(prepareAdvanceInvoiceValues(null)).toEqual({});
  });
});
