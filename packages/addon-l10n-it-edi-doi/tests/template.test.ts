import { describe, expect, test } from 'bun:test';
import {
  chartTemplateCompanyDefaults,
  DOI_FISCAL_POSITION_TEMPLATE_VALUES,
  DOI_FISCAL_POSITION_XMLID,
  DOI_TAX_TEMPLATE_VALUES,
  DOI_TAX_XMLID,
} from '@odoo/addon-l10n-it-edi-doi';

describe('chart template payload', () => {
  test('company defaults (account_chart_template.py:19-26)', () => {
    expect(chartTemplateCompanyDefaults()).toEqual({
      l10n_it_edi_doi_tax_id: '00di',
      l10n_it_edi_doi_fiscal_position_id: 'declaration_of_intent_fiscal_position',
    });
  });

  test('the exempt 0% sale tax (data/template/account.tax-it.csv)', () => {
    expect(DOI_TAX_XMLID).toBe('00di');
    expect(DOI_TAX_TEMPLATE_VALUES).toMatchObject({
      id: '00di',
      name: '0% E',
      description: 'Declaration of Intent',
      invoiceLabel: '0%',
      amount: 0,
      amountType: 'percent',
      typeTaxUse: 'sale',
      taxGroupId: 'tax_group_fuori',
      exemptReason: 'N3.5',
      invoiceLegalNotes: 'art. 8, c. 1, lett. c) D.P.R. 633/1972',
      fiscalPositionIds: ['declaration_of_intent_fiscal_position'],
      originalTaxIds: ['10v', '5v', '4v', '22v'],
    });
  });

  test('the fiscal position (data/template/account.fiscal.position-it.csv)', () => {
    expect(DOI_FISCAL_POSITION_XMLID).toBe('declaration_of_intent_fiscal_position');
    expect(DOI_FISCAL_POSITION_TEMPLATE_VALUES).toMatchObject({
      id: 'declaration_of_intent_fiscal_position',
      name: 'Declaration of Intent',
      nameIt: 'Dichiarazione di Intento',
      sequence: 10,
      autoApply: false,
      vatRequired: false,
    });
  });
});
