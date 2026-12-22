import { describe, expect, test } from 'bun:test';

import { greekBusinessRuleConstraints, type GreekBusinessRuleInput } from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_edi_xml_ubl_gr.py:127-154
// (Odoo 20).

describe('greekBusinessRuleConstraints (account_edi_xml_ubl_gr.py:127-154)', () => {
  const valid: GreekBusinessRuleInput = {
    supplierVat: 'EL123456783',
    buyerVat: 'EL094259216',
    invType: '1.1',
    mark: '400001958317039',
    contractingAuthorityName: 'Ministry of justice',
    contractingAuthorityCode: '2048.8010430600.00061',
    moveType: 'out_invoice',
    budgetType: '1',
    projectReference: '13213422222',
    reversedEntry: false,
    lines: [{ hasProduct: true, cpvCode: '123123' }],
  };

  test('the fixture invoice has no violation', () => {
    expect(greekBusinessRuleConstraints(valid)).toEqual({});
  });

  test('each header rule reports its code and message', () => {
    const cases: [Partial<GreekBusinessRuleInput>, string, string][] = [
      [{ invType: null }, 'gr_r_001_5', 'Missing Greek Invoice type'],
      [{ supplierVat: '123' }, 'gr_r_003', "Supplier VAT must start with 'EL'"],
      [{ mark: null }, 'gr_r_004_1', 'M.AR.K number is required for Suppliers'],
      [{ buyerVat: null }, 'gr_r_006', "Buyer VAT must start with prefix 'EL'"],
      [
        { contractingAuthorityName: null },
        'gr_bt_10',
        'Contracting authority name is required for Greek buyer',
      ],
      [
        { contractingAuthorityCode: null },
        'gr_bt_46',
        'Contracting authority code is required for Greek buyer',
      ],
      [
        { budgetType: null },
        'gr_r_007',
        'Budget Type and Project reference is required for B2G invoicing',
      ],
      [
        { moveType: 'out_refund' },
        'gr_bt_25',
        'A Greek CIUS credit note must reference the original invoice.',
      ],
    ];
    for (const [override, code, message] of cases) {
      expect(greekBusinessRuleConstraints({ ...valid, ...override })[code]).toBe(message);
    }
  });

  test('a correlated credit note passes gr_bt_25', () => {
    const constraints = greekBusinessRuleConstraints({
      ...valid,
      moveType: 'out_refund',
      reversedEntry: true,
    });
    expect(constraints.gr_bt_25).toBeUndefined();
    expect(constraints.gr_r_007).toBeUndefined();
  });

  test('a product line without CPV code reports gr_bt_158', () => {
    expect(
      greekBusinessRuleConstraints({ ...valid, lines: [{ hasProduct: true, cpvCode: null }] })
        .gr_bt_158,
    ).toBe(
      'Each invoice line with a product must have a CPV code for Greek B2G invoicing.' +
        'Set CPV code on the product or on the line.',
    );
    expect(
      greekBusinessRuleConstraints({ ...valid, lines: [{ hasProduct: false, cpvCode: null }] })
        .gr_bt_158,
    ).toBeUndefined();
  });

  test('all violations are reported together', () => {
    expect(
      Object.keys(
        greekBusinessRuleConstraints({
          ...valid,
          invType: null,
          mark: null,
          moveType: 'out_refund',
          lines: [{ hasProduct: true }],
        }),
      ),
    ).toEqual(['gr_r_001_5', 'gr_r_004_1', 'gr_bt_25', 'gr_bt_158']);
  });
});
