import { describe, expect, test } from 'bun:test';

import {
  DE_BUNDLES,
  DE_SHARED_COMPANY_DEFAULTS,
  DE_TEMPLATE_CODES,
  deChartTemplateDefaults,
  deUtilityBankAccountTags,
} from '@odoo/addon-l10n-de';

describe('chart-template defaults (pinned odoo-old 67611077d3ee)', () => {
  test('chart_template.py:9-16 shared company defaults', () => {
    expect(DE_SHARED_COMPANY_DEFAULTS).toEqual({
      external_report_layout_id: 'l10n_din5008.external_layout_din5008',
      paperformat_id: 'l10n_din5008.paperformat_euro_din',
      restrictive_audit_trail: true,
    });
  });

  test('template data is the SKR03/SKR04 name and 4 code digits', () => {
    expect(deChartTemplateDefaults('de_skr03')).toMatchObject({
      templateCode: 'de_skr03',
      codeDigits: '4',
      name: 'German Chart of Accounts SKR03',
    });
    expect(deChartTemplateDefaults('de_skr04')).toMatchObject({
      templateCode: 'de_skr04',
      codeDigits: '4',
      name: 'German chart of accounts SKR04',
    });
  });

  test('company defaults match template_de_skr03.py', () => {
    const company = deChartTemplateDefaults('de_skr03').company;
    expect(company['account_fiscal_country_id']).toBe('base.de');
    expect(company['bank_account_code_prefix']).toBe('120');
    expect(company['cash_account_code_prefix']).toBe('100');
    expect(company['transfer_account_code_prefix']).toBe('1360');
    expect(company['account_sale_tax_id']).toBe('tax_ust_19_skr03');
    expect(company['account_purchase_tax_id']).toBe('tax_vst_19_skr03');
    expect(company['receivable_account_id']).toBe('account_1410');
    expect(company['payable_account_id']).toBe('account_1610');
    expect(company).not.toHaveProperty('default_cash_difference_income_account_id');
  });

  test('company defaults match template_de_skr04.py', () => {
    const company = deChartTemplateDefaults('de_skr04').company;
    expect(company['bank_account_code_prefix']).toBe('180');
    expect(company['transfer_account_code_prefix']).toBe('1460');
    expect(company['default_cash_difference_income_account_id']).toBe('chart_skr04_9991');
    expect(company['default_cash_difference_expense_account_id']).toBe('chart_skr04_9994');
    expect(Object.keys(company)).toHaveLength(18);
  });

  test('reconcile models are six discount/loss models per template', () => {
    const models = deChartTemplateDefaults('de_skr03').reconcileModels;
    expect(models).toHaveLength(6);
    expect(models[0]).toEqual({
      xmlid: 'reconcile_3731',
      name: 'Discount-EK-7%',
      line_ids: [
        {
          account_xmlid: 'account_3731',
          amount_type: 'percentage',
          tax_xmlids: ['tax_vst_7_skr03'],
          amount_string: '100',
          label: 'Discount-EK-7%',
        },
      ],
    });
    expect(deChartTemplateDefaults('de_skr04').reconcileModels[0]?.xmlid).toBe('reconcile_5731');
  });

  test('account defaults keep Odoo field names', () => {
    const accounts = deChartTemplateDefaults('de_skr03').accounts;
    expect(Object.keys(accounts)).toHaveLength(49);
    expect(accounts['account_7200']).toEqual({
      account_stock_expense_id: 'account_3000',
      account_stock_variation_id: 'account_3955',
    });
    expect(accounts['account_0025']).toEqual({
      depreciation_model_id: 'asset_5_year_linear',
      asset_depreciation_account_id: 'account_0026',
      asset_expense_account_id: 'account_4822',
    });
    expect(Object.keys(deChartTemplateDefaults('de_skr04').accounts)).toHaveLength(45);
  });

  test('every account, tax and depreciation target exists in the bundle', () => {
    for (const template of DE_TEMPLATE_CODES) {
      const defaults = deChartTemplateDefaults(template);
      const bundle = DE_BUNDLES[template];
      const accountXmlids = new Set(bundle.accounts.map((row) => row.xmlid));
      const taxXmlids = new Set(bundle.taxes.map((row) => row.xmlid));
      const depreciationXmlids = new Set(bundle.depreciationModels.map((row) => row.xmlid));
      const values = [
        ...Object.values(defaults.company),
        ...Object.values(defaults.accounts).flatMap((fields) => Object.values(fields)),
      ];
      for (const value of values) {
        if (typeof value !== 'string') continue;
        if (value.startsWith('account_') || value.startsWith('chart_skr04_')) {
          expect(accountXmlids.has(value)).toBe(true);
        } else if (value.startsWith('tax_')) {
          expect(taxXmlids.has(value)).toBe(true);
        } else if (value.startsWith('asset_')) {
          expect(depreciationXmlids.has(value)).toBe(true);
        }
      }
    }
  });
});

describe('deUtilityBankAccountTags (chart_template.py:18-26)', () => {
  test('assigns one tag to suspense and transfer for both German templates', () => {
    expect(deUtilityBankAccountTags('de_skr03')).toEqual({
      suspenseTagXmlid: 'l10n_de.tag_de_asset_bs_B_II_4',
      transferTagXmlid: 'l10n_de.tag_de_asset_bs_B_IV',
    });
    expect(deUtilityBankAccountTags('de_skr04')).toEqual(deUtilityBankAccountTags('de_skr03'));
  });

  test('does nothing for another template', () => {
    expect(deUtilityBankAccountTags('vn')).toBeNull();
    expect(deUtilityBankAccountTags('generic')).toBeNull();
  });
});
