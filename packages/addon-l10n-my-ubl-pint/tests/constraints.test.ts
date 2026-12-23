import { describe, expect, test } from 'bun:test';

import { pintMyExportInvoiceConstraints } from '@odoo/addon-l10n-my-ubl-pint';

// Odoo 20 source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:111-131.

describe('PINT MY export constraints', () => {
  test('the tax_on_line and cen_en16931_tax_line parent constraints are dropped', () => {
    const baseConstraints = {
      tax_on_line: 'a tax is required',
      cen_en16931_tax_line: 'a tax line is required',
      another: 'kept',
    };
    const constraints = pintMyExportInvoiceConstraints({ baseConstraints, taxTotalNodes: [] });
    expect(constraints).toEqual({ another: 'kept' });
    expect(baseConstraints).toHaveProperty('tax_on_line');
  });

  test('a missing parent key is not an error', () => {
    expect(pintMyExportInvoiceConstraints({ taxTotalNodes: [] })).toEqual({});
  });

  // Odoo compares tax_category_node['cbc:ID'] with the string 'O', while the
  // document node builder stores {'_text': 'O'}: the comparison never matches.
  // The quirk is kept, not fixed.
  test('an O tax category does not set the SST message (faithful node comparison)', () => {
    const taxTotalNodes = [
      {
        'cac:TaxSubtotal': [
          {
            'cbc:Percent': { _text: 10 },
            'cac:TaxCategory': [{ 'cbc:ID': { _text: 'O' } }],
          },
        ],
      },
    ];
    const constraints = pintMyExportInvoiceConstraints({ taxTotalNodes });
    expect(constraints['peppol_my_sst_registration']).toBeUndefined();
  });

  test('a non-O tax category is ignored', () => {
    const taxTotalNodes = [
      {
        'cac:TaxSubtotal': [
          {
            'cbc:Percent': { _text: 10 },
            'cac:TaxCategory': [{ 'cbc:ID': { _text: 'SA' } }],
          },
        ],
      },
    ];
    expect(pintMyExportInvoiceConstraints({ taxTotalNodes })).toEqual({});
  });
});
