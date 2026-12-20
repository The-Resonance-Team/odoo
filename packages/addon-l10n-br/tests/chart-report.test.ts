import { describe, expect, test } from 'bun:test';

import {
  BR_ACCOUNTS,
  BR_CHART_TEMPLATE_DEFAULTS,
  BR_COUNTS,
  BR_DEPRECIATION_MODELS,
  BR_FISCAL_POSITIONS,
  BR_PROVENANCE,
  BR_TAXES,
  BR_TAX_GROUPS,
  BR_TAX_REPORTS,
  type BrTaxReport,
} from '@odoo/addon-l10n-br';

// The counts are asserted by generate/chart-bundle.ts and
// generate/tax-report-bundle.ts against the pinned odoo-old sources.
describe('Brazilian chart bundle', () => {
  test('provenance and counts', () => {
    expect(BR_PROVENANCE.module).toBe('l10n_br');
    expect(BR_PROVENANCE.template).toBe('br');
    expect(BR_PROVENANCE.odooCommit).toBe('67611077d3ee');
    expect(BR_COUNTS).toEqual({
      accountRows: 1200,
      taxGroups: 160,
      depreciationModels: 6,
      fiscalPositions: 4,
      fiscalPositionAccountLinks: 2,
      taxes: 323,
      repartitionLines: 1292,
      tagNames: 1158,
      fiscalPositionLinks: 15,
      originalTaxLinks: 16,
    });
  });

  test('accounts keep the CSV values and translations', () => {
    expect(BR_ACCOUNTS).toHaveLength(1200);
    const cash = BR_ACCOUNTS.find((row) => row.xmlid === 'account_template_101010101');
    expect(cash).toEqual({
      xmlid: 'account_template_101010101',
      code: '1.01.01.01.01',
      name: { en_US: 'Cash - Head Office', pt_BR: 'Caixa Matriz' },
      description: {},
      accountType: 'asset_cash',
      reconcile: null,
      nonTrade: null,
      depreciationModelXmlid: null,
    });
  });

  test('tax groups and depreciation models', () => {
    expect(BR_TAX_GROUPS).toHaveLength(160);
    expect(BR_TAX_GROUPS[0]).toEqual({
      xmlid: 'tax_group_icms_0',
      name: { en_US: 'ICMS 0%', pt_BR: 'ICMS 0%' },
      countryCode: 'BR',
    });
    expect(BR_DEPRECIATION_MODELS).toHaveLength(6);
    expect(BR_DEPRECIATION_MODELS[0]).toEqual({
      xmlid: 'asset_no_depreciation',
      method: 'no_depreciation',
      methodNumber: 0,
      methodPeriod: 12,
      methodProgressFactor: null,
    });
  });

  test('fiscal positions carry the l10n_br type and account mappings', () => {
    expect(BR_FISCAL_POSITIONS).toHaveLength(4);
    expect(BR_FISCAL_POSITIONS.map((fp) => fp.fpType)).toEqual([
      'internal',
      null,
      'ss_nnm',
      'interstate',
    ]);
    const foreign = BR_FISCAL_POSITIONS.find((fp) => fp.xmlid === 'fiscal_position_template_2');
    expect(foreign?.accountLinks).toEqual([
      { srcXmlid: 'account_template_30101010105', destXmlid: 'account_template_30101010101' },
      { srcXmlid: 'account_template_30101010106', destXmlid: 'account_template_30101010103' },
    ]);
  });

  test('taxes keep repartition lines, tags and links', () => {
    expect(BR_TAXES).toHaveLength(323);
    const icms = BR_TAXES.find((tax) => tax.xmlid === 'tax_template_out_icms_interno17');
    expect(icms?.amount).toBe(17);
    expect(icms?.typeTaxUse).toBe('sale');
    expect(icms?.taxDiscount).toBe(true);
    expect(icms?.taxGroupXmlid).toBe('tax_group_icms_17');
    expect(icms?.fiscalPositionXmlids).toEqual(['fiscal_position_template_1']);
    expect(icms?.originalTaxXmlids).toEqual(['tax_template_out_icms_externo17']);
    expect(icms?.repartitionLines).toEqual([
      {
        repartitionType: 'base',
        documentType: 'invoice',
        tagNames: ['ICMS_1'],
        accountXmlid: null,
      },
      {
        repartitionType: 'tax',
        documentType: 'invoice',
        tagNames: ['ICMS_2'],
        accountXmlid: 'account_template_201010903',
      },
      { repartitionType: 'base', documentType: 'refund', tagNames: ['ICMS_1'], accountXmlid: null },
      {
        repartitionType: 'tax',
        documentType: 'refund',
        tagNames: ['ICMS_2'],
        accountXmlid: 'account_template_101020302',
      },
    ]);
  });
});

describe('chart template defaults', () => {
  test('template_br.py values', () => {
    expect(BR_CHART_TEMPLATE_DEFAULTS.codeDigits).toBe('6');
    expect(Object.keys(BR_CHART_TEMPLATE_DEFAULTS.company)).toHaveLength(22);
    expect(BR_CHART_TEMPLATE_DEFAULTS.company.account_fiscal_country_id).toBe('base.br');
    expect(BR_CHART_TEMPLATE_DEFAULTS.company.account_sale_tax_id).toBe(
      'tax_template_out_icms_interno17',
    );
    expect(BR_CHART_TEMPLATE_DEFAULTS.journals.sale).toEqual({
      l10n_br_invoice_serial: '1',
      refund_sequence: false,
    });
    expect(BR_CHART_TEMPLATE_DEFAULTS.journals.purchase).toEqual({
      default_account_id: 'account_template_30101090199',
    });
    expect(Object.keys(BR_CHART_TEMPLATE_DEFAULTS.accounts)).toHaveLength(32);
    expect(BR_CHART_TEMPLATE_DEFAULTS.accounts.account_template_101030101).toEqual({
      account_stock_expense_id: 'account_template_30101030102',
      account_stock_variation_id: 'account_template_30101030102',
    });
  });
});

describe('Brazilian tax report structure', () => {
  test('counts and provenance', () => {
    expect(BR_TAX_REPORTS.provenance).toEqual({
      odooCommit: '67611077d3ee',
      xml: 'data/account_tax_report_data.xml',
    });
    expect(BR_TAX_REPORTS.counts).toEqual({
      reports: 16,
      columns: 16,
      lines: 135,
      expressions: 135,
    });
    expect(BR_TAX_REPORTS.reports).toHaveLength(16);
  });

  test('ICMS report keeps sequences, hierarchy and references', () => {
    const report = BR_TAX_REPORTS.reports.find(
      (item) => item.xmlid === 'icms_tax_report',
    ) as BrTaxReport;
    expect(report.sequence).toBe(10);
    expect(report.countryRef).toBe('base.br');
    expect(report.rootReportRef).toBe('account.generic_tax_report');
    expect(report.allowForeignVat).toBe(true);
    expect(report.availabilityCondition).toBe('country');
    expect(report.columns).toEqual([
      {
        xmlid: 'icms_tax_report_balance',
        sequence: 20,
        name: { en_US: 'Balance', pt_BR: 'Saldo' },
        expressionLabel: 'balance',
        figureType: 'monetary',
      },
    ]);
    expect(report.lines.map((line) => [line.xmlid, line.sequence, line.hierarchyLevel])).toEqual([
      ['tax_report_icms', 30, 0],
      ['tax_report_icms_tributada', 40, 3],
      ['tax_report_icms_1', 50, 5],
      ['tax_report_icms_tributada_com', 60, 3],
      ['tax_report_icms_2', 70, 5],
    ]);
    const parent = report.lines[0];
    expect(parent?.parentXmlid).toBeNull();
    // _compute_foldability checks children first, so a parent is always unfolded.
    expect(parent?.foldability).toBe('always_unfolded');
    expect(parent?.expressions[0]?.engine).toBe('aggregation');
    expect(parent?.expressions[0]?.references.lineCodes).toEqual([
      'TRIBUTADA_INTEGRALMENTE',
      'TRIBUTADA_E_COM_COBRANCA_DO_ICMS_POR_SUBSTITUICAO_TRIBUTARIA',
    ]);
    const tagLine = report.lines[2];
    expect(tagLine?.parentXmlid).toBe('tax_report_icms_tributada');
    expect(tagLine?.expressions[0]?.engine).toBe('tax_tags');
    expect(tagLine?.expressions[0]?.formula).toBe('-ICMS_1');
    expect(tagLine?.expressions[0]?.references.tags).toEqual(['ICMS_1']);
  });

  test('a line with children is always unfolded', () => {
    const report = BR_TAX_REPORTS.reports.find((item) => item.xmlid === 'cbs_tax_report');
    const parent = report?.lines.find(
      (line) => line.expressions.length && line.foldability === 'always_unfolded',
    );
    expect(parent?.foldability).toBe('always_unfolded');
  });
});
