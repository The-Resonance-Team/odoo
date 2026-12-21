import { describe, expect, test } from 'bun:test';

import {
  AR_CHART_BUNDLE,
  AR_CHART_TEMPLATE_CODES,
  AR_CHART_TEMPLATE_METADATA,
  AR_CHART_TEMPLATE_PARENTS,
  AR_CHART_TEMPLATES,
  L10nArError,
  accountParentXmlid,
  accountsDataDescriptions,
  arChartLoadingDefaults,
  arChartTemplate,
  arChartTemplateChain,
  arChartTemplateDefaults,
} from '@odoo/addon-l10n-ar';

describe('AR chart bundle', () => {
  test('pins the generated counts', () => {
    expect(AR_CHART_TEMPLATE_CODES).toEqual(['ar_base', 'ar_ex', 'ar_ri']);
    expect(AR_CHART_BUNDLE.provenance.odooCommit).toBe('67611077d3ee');
    expect(AR_CHART_BUNDLE.counts).toEqual({
      templates: 3,
      accounts: 381,
      taxGroups: 120,
      taxes: 75,
      fiscalPositions: 4,
      depreciationModels: 4,
      repartitionLines: 300,
      taxGroupVatCodes: 27,
      taxGroupTributeCodes: 93,
      fiscalPositionLinks: 4,
      taxFiscalPositionLinks: 35,
      taxOriginalLinks: 16,
    });
  });

  test('each template keeps its own rows', () => {
    expect(arChartTemplate('ar_base').accounts).toHaveLength(285);
    expect(arChartTemplate('ar_base').taxGroups).toHaveLength(40);
    expect(arChartTemplate('ar_base').taxes).toHaveLength(26);
    expect(arChartTemplate('ar_ex').accounts).toHaveLength(66);
    expect(arChartTemplate('ar_ex').taxes).toHaveLength(27);
    expect(arChartTemplate('ar_ri').accounts).toHaveLength(30);
    expect(arChartTemplate('ar_ri').taxes).toHaveLength(22);
    expect(arChartTemplate('ar_ri').fiscalPositions.map((row) => row.xmlid)).toEqual([
      'fiscal_position_template_exempt_operations',
      'fiscal_position_template_free_zone',
      'fiscal_position_template_iva_no_corresponde',
      'l10n_ar_domestic_fiscal_position',
    ]);
  });

  test('inheritance is ar_ri -> ar_ex -> ar_base', () => {
    expect(AR_CHART_TEMPLATE_PARENTS).toEqual({
      ar_base: [],
      ar_ex: ['ar_base'],
      ar_ri: ['ar_ex', 'ar_base'],
    });
    expect(arChartTemplateChain('ar_ri')).toEqual(['ar_ri', 'ar_ex', 'ar_base']);
    expect(arChartTemplateChain('ar_base')).toEqual(['ar_base']);
  });

  test('representative rows keep their source values', () => {
    const vat21 = AR_CHART_TEMPLATES.ar_base.taxGroups.find(
      (row) => row.xmlid === 'tax_group_iva_21',
    );
    expect(vat21).toEqual(expect.objectContaining({ vatAfipCode: '5', countryCode: 'AR' }));
    const debit = AR_CHART_TEMPLATES.ar_ri.accounts.find(
      (row) => row.xmlid === 'ri_iva_debito_fiscal',
    );
    expect(debit).toEqual(
      expect.objectContaining({ code: '2.1.3.03.010', accountType: 'liability_current' }),
    );
    const sale21 = AR_CHART_TEMPLATES.ar_ri.taxes.find(
      (row) => row.xmlid === 'ri_tax_vat_21_ventas',
    );
    expect(
      sale21?.repartitionLines.map((line) => `${line.repartitionType}/${line.documentType}`),
    ).toEqual(['base/invoice', 'tax/invoice', 'base/refund', 'tax/refund']);
  });

  test('every tax has repartition lines and every tax group is Argentinean', () => {
    for (const template of AR_CHART_TEMPLATE_CODES) {
      for (const tax of arChartTemplate(template).taxes) {
        expect(tax.repartitionLines.length).toBeGreaterThan(0);
      }
      for (const group of arChartTemplate(template).taxGroups) {
        expect(group.countryCode).toBe('AR');
      }
    }
  });
});

describe('AR chart template defaults', () => {
  test('pins the template metadata', () => {
    expect(AR_CHART_TEMPLATE_METADATA).toEqual({
      ar_base: {
        name: 'Generic Chart of Accounts Argentina Single Taxpayer / Basis',
        parent: null,
        codeDigits: '12',
        sequence: 1,
      },
      ar_ex: {
        name: 'Argentine Generic Chart of Accounts for Exempt Individuals',
        parent: 'ar_base',
        codeDigits: '12',
        sequence: 2,
      },
      ar_ri: {
        name: 'Argentine Generic Chart of Accounts for Registered Accountants',
        parent: 'ar_ex',
        codeDigits: '12',
        sequence: 0,
      },
    });
  });

  test('ar_base writes the company, sale journal and account defaults', () => {
    const defaults = arChartTemplateDefaults('ar_base');
    expect(defaults.company.accountFiscalCountryId).toEqual({
      kind: 'ref',
      model: 'res.country',
      xmlid: 'base.ar',
    });
    expect(defaults.company.bankAccountCodePrefix).toEqual({ kind: 'literal', value: '1.1.1.02.' });
    expect(defaults.company.displayInvoiceTaxCompanyCurrency).toEqual({
      kind: 'literal',
      value: false,
    });
    expect(defaults.journals.sale).toEqual({
      name: { kind: 'text', value: { en_US: 'Ventas Preimpreso' } },
      code: { kind: 'literal', value: '0001' },
      l10n_ar_afip_pos_number: { kind: 'literal', value: '1' },
      l10n_ar_afip_pos_partner_id: { kind: 'companyPartner' },
      l10n_ar_afip_pos_system: { kind: 'literal', value: 'II_IM' },
      refundSequence: { kind: 'literal', value: false },
    });
    expect(defaults.accounts.base_rodados).toEqual({
      assetDepreciationAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'base_amortizacion_acumulada_rodados',
      },
      assetExpenseAccountId: {
        kind: 'ref',
        model: 'account.account',
        xmlid: 'base_amortizacion_rodados',
      },
    });
  });

  test('ar_ex and ar_ri only carry their company defaults', () => {
    const exempt = arChartTemplateDefaults('ar_ex');
    expect(Object.keys(exempt.accounts)).toEqual([]);
    expect(Object.keys(exempt.journals)).toEqual([]);
    expect(exempt.company.accountSaleTaxId).toBeUndefined();
    const ri = arChartTemplateDefaults('ar_ri');
    expect(ri.company.accountSaleTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'ri_tax_vat_21_ventas',
    });
    expect(ri.company.accountPurchaseTaxId).toEqual({
      kind: 'ref',
      model: 'account.tax',
      xmlid: 'ri_tax_vat_21_compras',
    });
  });

  test('every referenced target resolves through the template chain', () => {
    for (const template of AR_CHART_TEMPLATE_CODES) {
      expect(() => arChartTemplateDefaults(template)).not.toThrow();
    }
  });

  test('a missing target fails closed', () => {
    const withoutPayable = {
      ...AR_CHART_TEMPLATES,
      ar_base: {
        ...AR_CHART_TEMPLATES.ar_base,
        accounts: AR_CHART_TEMPLATES.ar_base.accounts.filter(
          (row) => row.xmlid !== 'base_proveedores',
        ),
      },
    };
    let error: L10nArError | null = null;
    try {
      arChartTemplateDefaults('ar_base', withoutPayable);
    } catch (caught) {
      error = caught as L10nArError;
    }
    expect(error).toBeInstanceOf(L10nArError);
    expect(error?.code).toBe('unknown_template_default_target');
    expect(error?.message).toContain('company.payableAccountId');
    expect(error?.message).toContain('account.account base_proveedores');
  });

  test('chart loading writes responsibility, country and rounding', () => {
    expect(arChartLoadingDefaults('ar_base')).toEqual({
      responsibilityXmlid: 'l10n_ar.res_RM',
      countryXmlid: 'base.ar',
      taxCalculationRoundingMethod: 'round_globally',
      removesDefaultPurchaseTax: true,
    });
    expect(arChartLoadingDefaults('ar_ri').responsibilityXmlid).toBe('l10n_ar.res_IVARI');
    expect(arChartLoadingDefaults('ar_ri').removesDefaultPurchaseTax).toBe(false);
  });

  test('account parent overrides and generated account descriptions', () => {
    expect(accountParentXmlid('1.1.1.02.', 'ar_base')).toBe('account_group_bancos');
    expect(accountParentXmlid('1.1.1.01.', 'ar_ex')).toBe('account_group_caja');
    expect(accountParentXmlid('6.0.00.00.', 'ar_ri')).toBe('account_group_cuentas_puentes');
    expect(accountParentXmlid('9.9.', 'ar_ri')).toBeNull();
    expect(accountsDataDescriptions('AR')).toEqual({
      default_cash_difference_expense_account_id: 'Cash count differences recognized as loss.',
      account_journal_early_pay_discount_loss_account_id:
        'Discounts granted for early payment recognized as loss.',
    });
    expect(accountsDataDescriptions('US')).toEqual({});
  });
});
