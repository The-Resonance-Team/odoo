import { describe, expect, test } from 'bun:test';

import { bdWithholdingTaxDemoTax, bdWithholdingTaxGroupDemo } from '@odoo/addon-l10n-bd';

describe('bdWithholdingTaxDemoTax (demo/account_demo.py:17-45)', () => {
  test('pins the demo VDS tax', () => {
    expect(bdWithholdingTaxDemoTax()).toEqual({
      withholding_demo_tax: {
        xmlid: 'withholding_demo_tax',
        name: { en_US: 'VDS 15%' },
        amount: '-15',
        taxGroupXmlid: 'tax_group_bd_vds',
        description: { en_US: 'VAT Deducted at Source' },
        invoiceLabel: { en_US: 'VDS 15%' },
        invoiceRepartitionLines: [
          { repartitionType: 'base', accountXmlid: null },
          { repartitionType: 'tax', accountXmlid: 'l10n_bd_211530' },
        ],
        refundRepartitionLines: [
          { repartitionType: 'base', accountXmlid: null },
          { repartitionType: 'tax', accountXmlid: 'l10n_bd_211530' },
        ],
      },
    });
  });
});

describe('bdWithholdingTaxGroupDemo (demo/account_demo.py:10-15)', () => {
  const groups = {
    withholding_demo_tax_group: { name: 'WTH' },
    other_demo_tax_group: { name: 'Other' },
  };

  test('template bd drops only the generic WTH group', () => {
    expect(bdWithholdingTaxGroupDemo(groups, 'bd')).toEqual({
      other_demo_tax_group: { name: 'Other' },
    });
  });

  test('other templates keep every group', () => {
    expect(bdWithholdingTaxGroupDemo(groups, 'vn')).toEqual(groups);
  });

  test('never mutates the input mapping', () => {
    const input = { ...groups };
    const result = bdWithholdingTaxGroupDemo(input, 'bd');
    expect(input).toEqual(groups);
    expect(result).not.toBe(input);
  });
});
