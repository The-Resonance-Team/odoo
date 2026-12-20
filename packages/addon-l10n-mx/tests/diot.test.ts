import { describe, expect, test } from 'bun:test';

import {
  MX_DIOT_REPORT,
  MX_TAXES,
  mxDiotColumnFor,
  mxDiotExpressionFor,
  mxDiotTagReferences,
} from '@odoo/addon-l10n-mx';

describe('MX DIOT report structure', () => {
  test('carries the report header of account_report_diot.xml', () => {
    expect(MX_DIOT_REPORT.header).toEqual({
      xmlid: 'diot_report',
      name: { en_US: 'DIOT', es_419: 'DIOT' },
      rootReportXmlid: 'account.generic_tax_report',
      countryXmlid: 'base.mx',
      groupby: 'partner_id, id',
      filterShowDraft: true,
      filterPeriodComparison: false,
      loadMoreLimit: 80,
      filterUnfoldAll: false,
      defaultOpeningDateFilter: 'this_month',
      filterDateRange: true,
      filterPartner: true,
      filterMultiCompany: 'selector',
      availabilityCondition: 'country',
    });
  });

  test('carries 25 columns with sequences 10 to 34', () => {
    expect(MX_DIOT_REPORT.columns).toHaveLength(25);
    expect(MX_DIOT_REPORT.columns.map((column) => column.sequence)).toEqual(
      Array.from({ length: 25 }, (_, index) => 10 + index),
    );
    expect(new Set(MX_DIOT_REPORT.columns.map((column) => column.expressionLabel)).size).toBe(25);
    expect(MX_DIOT_REPORT.columns[0]?.name).toEqual({
      en_US: 'Paid 8 % Northern',
      es_419: 'Pagado al 8% Norte',
    });
    expect(MX_DIOT_REPORT.columns[24]?.expressionLabel).toBe('no_obj');
  });

  test('carries one fully unfolded line with 36 expressions', () => {
    expect(MX_DIOT_REPORT.lines).toHaveLength(1);
    const line = MX_DIOT_REPORT.lines[0];
    expect(line?.xmlid).toBe('diot_report_line');
    expect(line?.hierarchyLevel).toBe(0);
    expect(line?.foldability).toBe('always_unfolded');
    expect(line?.expressionXmlids).toHaveLength(36);
    expect(line?.expressionXmlids).toEqual(MX_DIOT_REPORT.expressions.map((e) => e.xmlid));
  });

  test('has 31 tax_tags and 5 domain expressions', () => {
    const engines = MX_DIOT_REPORT.expressions.map((expression) => expression.engine);
    expect(engines.filter((engine) => engine === 'tax_tags')).toHaveLength(31);
    expect(engines.filter((engine) => engine === 'domain')).toHaveLength(5);
    const domainLabels = MX_DIOT_REPORT.expressions
      .filter((expression) => expression.engine === 'domain')
      .map((expression) => expression.label);
    expect(domainLabels).toEqual([
      'paid_8_n_wnc',
      'paid_8_s_wnc',
      'paid_16_wnc',
      'paid_16_imp_wnc',
      'paid_16_imp_int_wnc',
    ]);
    for (const expression of MX_DIOT_REPORT.expressions) {
      if (expression.engine !== 'domain') continue;
      expect(expression.subformula).toBe('sum');
      expect(expression.formula?.startsWith("['|'")).toBe(true);
    }
  });

  test('tax_tags formulas keep their sign and tag name', () => {
    const references = mxDiotTagReferences();
    expect(references).toHaveLength(31);
    const byLabel = new Map(references.map((reference) => [reference.expressionLabel, reference]));
    expect(byLabel.get('paid_16')).toEqual({
      expressionLabel: 'paid_16',
      tagName: 'DIOT: 16%',
      negated: false,
    });
    expect(byLabel.get('refunds_8_n')).toEqual({
      expressionLabel: 'refunds_8_n',
      tagName: 'DIOT: Refunds 8% N.',
      negated: true,
    });
    expect(byLabel.get('withheld')).toEqual({
      expressionLabel: 'withheld',
      tagName: 'DIOT: Retención',
      negated: true,
    });
  });

  test('pins the report-only tag references that no Mexican tax uses', () => {
    const taxTagNames = new Set(
      MX_TAXES.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
    );
    const missing = mxDiotTagReferences()
      .map((reference) => reference.tagName)
      .filter((tagName) => !taxTagNames.has(tagName))
      .sort();
    // The DIOT report declares these tags but no l10n_mx tax repartition line
    // carries them: the report is ready for data the addon does not ship.
    expect(missing).toEqual([
      'DIOT: 16% IMP INT NO ACREDITABLE',
      'DIOT: 16% IMP INT NO ACREDITABLE TAX',
      'DIOT: 16% IMP NO ACREDITABLE',
      'DIOT: 16% IMP NO ACREDITABLE TAX',
      'DIOT: 8% N. NO ACREDITABLE',
      'DIOT: 8% N. NO ACREDITABLE TAX',
      'DIOT: 8% S. NO ACREDITABLE',
      'DIOT: 8% S. NO ACREDITABLE TAX',
      'DIOT: Exento Imports',
      'DIOT: No Tax Object',
    ]);
  });

  test('column and expression lookups', () => {
    expect(mxDiotColumnFor('paid_8_n_wnc')?.sequence).toBe(10);
    expect(mxDiotColumnFor('nope')).toBeNull();
    expect(mxDiotExpressionFor('paid_8_n_wnc')?.engine).toBe('domain');
    expect(mxDiotExpressionFor('nope')).toBeNull();
  });
});
