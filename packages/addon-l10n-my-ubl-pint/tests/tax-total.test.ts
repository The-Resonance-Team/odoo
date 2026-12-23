import { describe, expect, test } from 'bun:test';

import { pintMyTaxTotalNodes } from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:55-66
// and odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl.py:1517-1537.
// invoice_no_taxes.xml carries one TaxTotal with TaxAmount 0.00 and no subtotal.

const MYR = { name: 'MYR', decimalPlaces: 2 };

describe('PINT MY tax totals', () => {
  test('no tax total gets a zero one with the currency decimals (invoice_no_taxes.xml)', () => {
    const nodes = pintMyTaxTotalNodes([], MYR);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]?.['cbc:TaxAmount']).toEqual({ _text: '0.00', currencyID: 'MYR' });
    expect(nodes[0]?.['cac:TaxSubtotal']).toEqual([]);
    expect(nodes[0]?._currency).toEqual(MYR);
  });

  test('the zero amount follows the currency decimal places', () => {
    const nodes = pintMyTaxTotalNodes(undefined, { name: 'JPY', decimalPlaces: 0 });
    expect(nodes[0]?.['cbc:TaxAmount']).toEqual({ _text: '0', currencyID: 'JPY' });
  });

  test('existing tax totals are kept, as a copy', () => {
    const existing = [{ 'cbc:TaxAmount': { _text: '232.00', currencyID: 'EUR' } }];
    const nodes = pintMyTaxTotalNodes(existing, MYR);
    expect(nodes).toEqual(existing);
    expect(nodes).not.toBe(existing);
  });
});
