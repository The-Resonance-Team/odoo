import { describe, expect, test } from 'bun:test';

import { getAeClassifiedTaxCategoryNode, getAeTaxCategoryNode } from '@odoo/addon-l10n-ae-ubl-pint';

// Ported from odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
// :238-263 (Odoo 20 @ 67611077d3ee).

describe('tax category nodes (account_edi_xml_pint_ae.py:238-263)', () => {
  test('category E loses its VAT rate', () => {
    expect(
      getAeTaxCategoryNode({ 'cbc:ID': { _text: 'E' }, 'cbc:Percent': { _text: 0 } }, 'E'),
    ).toEqual({ 'cbc:ID': { _text: 'E' }, 'cbc:Percent': { _text: null } });
    expect(
      getAeTaxCategoryNode({ 'cbc:ID': { _text: 'S' }, 'cbc:Percent': { _text: 5 } }, 'S'),
    ).toEqual({ 'cbc:ID': { _text: 'S' }, 'cbc:Percent': { _text: 5 } });
  });

  test('a classified E line adds the exemption reason and drops the rate', () => {
    expect(
      getAeClassifiedTaxCategoryNode(
        {
          'cbc:ID': { _text: 'E' },
          'cbc:Percent': { _text: 0 },
          'cbc:TaxExemptionReasonCode': { _text: null },
          'cbc:TaxExemptionReason': { _text: null },
        },
        { code: 'E', exemptionReasonCode: 'DL8.46.3', exemptionReason: 'Bare land' },
      ),
    ).toEqual({
      'cbc:ID': { _text: 'E' },
      'cbc:Percent': { _text: null },
      'cbc:TaxExemptionReasonCode': { _text: 'DL8.46.3' },
      'cbc:TaxExemptionReason': { _text: 'Bare land' },
    });
  });

  test('another category keeps its rate and has no reason added', () => {
    expect(
      getAeClassifiedTaxCategoryNode(
        { 'cbc:ID': { _text: 'S' }, 'cbc:Percent': { _text: 5 } },
        { code: 'S' },
      ),
    ).toEqual({ 'cbc:ID': { _text: 'S' }, 'cbc:Percent': { _text: 5 } });
  });
});
