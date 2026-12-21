import { describe, expect, test } from 'bun:test';

import { IL_TAX_REPORT, IL_TAX_TAG_NAMES, type IlReportExpression } from '@odoo/addon-l10n-il';

const expressions: readonly IlReportExpression[] = IL_TAX_REPORT.lines.flatMap(
  (line) => line.expressions,
);
const lineCodes = new Set(
  IL_TAX_REPORT.lines.map((line) => line.code).filter((code) => code !== ''),
);
const byXmlid = new Map(
  expressions.flatMap((expression) =>
    expression.xmlid === null ? [] : [[expression.xmlid, expression] as const],
  ),
);
const expr = (xmlid: string): IlReportExpression => {
  const found = byXmlid.get(xmlid);
  if (!found) throw new Error(`missing expression ${xmlid}`);
  return found;
};
const byEngine = (engine: string): readonly IlReportExpression[] =>
  expressions.filter((expression) => expression.engine === engine);

describe('IL VAT report (PCN874) structure (pinned odoo-old 67611077d3ee)', () => {
  test('pins the XML counts: 1 column, 16 lines, 18 expressions', () => {
    expect(IL_TAX_REPORT.columns).toHaveLength(1);
    expect(IL_TAX_REPORT.lines).toHaveLength(16);
    expect(expressions).toHaveLength(18);
    expect(expressions.filter((expression) => expression.origin === 'xml')).toHaveLength(12);
    expect(
      expressions.filter((expression) => expression.origin === 'aggregation_formula'),
    ).toHaveLength(6);
    expect(byEngine('tax_tags')).toHaveLength(11);
    expect(byEngine('aggregation')).toHaveLength(7);
  });

  test('the header keeps the XML configuration', () => {
    expect(IL_TAX_REPORT).toMatchObject({
      xmlid: 'vat_report',
      countryRef: 'base.il',
      rootReportRef: 'account.generic_tax_report',
      allowForeignVat: true,
      availabilityCondition: 'country',
      sequence: 10,
    });
    expect(IL_TAX_REPORT.name.en_US).toBe('VAT Report (PCN874)');
    expect(IL_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'vat_report_balance',
        name: { en_US: 'Balance' },
        expressionLabel: 'balance',
        figureType: 'monetary',
        sequence: 20,
      },
    ]);
  });

  test('the line tree is complete and carries the auto_sequence order', () => {
    expect(new Set(IL_TAX_REPORT.lines.map((line) => line.xmlid)).size).toBe(16);
    const xmlids = new Set(IL_TAX_REPORT.lines.map((line) => line.xmlid));
    for (const line of IL_TAX_REPORT.lines) {
      if (line.parentXmlid !== null) expect(xmlids.has(line.parentXmlid)).toBe(true);
    }
    expect(IL_TAX_REPORT.lines.filter((line) => line.parentXmlid === null)).toHaveLength(6);
    expect(IL_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      IL_TAX_REPORT.lines.map((_, index) => 30 + index * 10),
    );
  });

  test('hierarchy levels are the XML values or _compute_hierarchy_level', () => {
    const byCode = new Map(IL_TAX_REPORT.lines.map((line) => [line.code, line]));
    expect(byCode.get('')?.hierarchyLevel).toBe(0);
    expect(byCode.get('ILTAX_OUT_BASE')?.hierarchyLevel).toBe(3);
    expect(byCode.get('ILTAX_OUT_BALANCE_00')?.hierarchyLevel).toBe(3);
    expect(byCode.get('ILTAX_IN_BALANCE_17')?.hierarchyLevel).toBe(3);
    expect(byCode.get('ILTAX_VAT_DUE')?.hierarchyLevel).toBe(0);
    expect(IL_TAX_REPORT.lines.filter((line) => line.hierarchyLevel === 3)).toHaveLength(10);
  });

  test('foldability follows _compute_foldability for this report', () => {
    expect(
      IL_TAX_REPORT.lines
        .filter((line) => line.foldability === 'never_unfolded')
        .map((line) => line.code),
    ).toEqual(['ILTAX_OUT_BASE', 'ILTAX_VAT_DUE']);
    expect(
      IL_TAX_REPORT.lines.filter((line) => line.foldability === 'always_unfolded'),
    ).toHaveLength(14);
  });

  test('formulas are verbatim, including sign, spacing and parentheses', () => {
    expect(expr('account_tax_report_line_out_base_tag').formula).toBe(
      'ILTAX_OUT_BASE.sale + ILTAX_OUT_BASE.purchase',
    );
    expect(expr('account_tax_report_line_out_base_tag_sale').formula).toBe('-VAT SALES (BASE)');
    expect(expr('account_tax_report_line_vat_in_fa_tag').formula).toBe('VAT INPUTS (fixed assets)');
    const due = IL_TAX_REPORT.lines.find((line) => line.code === 'ILTAX_VAT_DUE');
    expect(due?.expressions[0]?.formula).toBe(
      '(ILTAX_OUT_BALANCE_00.balance + ILTAX_OUT_BALANCE_PA.balance) - (ILTAX_IN_BALANCE_17.balance + ILTAX_IN_BALANCE_18.balance + ILTAX_IN_BALANCE_2_3.balance + ILTAX_IN_BALANCE_1_4.balance + ILTAX_IN_BALANCE_PA.balance) - ILTAX_VAT_IN_FA.balance',
    );
  });

  test('aggregation references resolve to report line codes', () => {
    for (const expression of byEngine('aggregation')) {
      expect(expression.references.tags).toEqual([]);
      expect(expression.references.lineCodes.length).toBeGreaterThan(0);
      for (const code of expression.references.lineCodes) expect(lineCodes.has(code)).toBe(true);
    }
    const due = IL_TAX_REPORT.lines.find((line) => line.code === 'ILTAX_VAT_DUE');
    expect(due?.expressions[0]?.references.lineCodes).toEqual([
      'ILTAX_OUT_BALANCE_00',
      'ILTAX_OUT_BALANCE_PA',
      'ILTAX_IN_BALANCE_17',
      'ILTAX_IN_BALANCE_18',
      'ILTAX_IN_BALANCE_2_3',
      'ILTAX_IN_BALANCE_1_4',
      'ILTAX_IN_BALANCE_PA',
      'ILTAX_VAT_IN_FA',
    ]);
    expect(expr('account_tax_report_line_out_base_tag').references.lineCodes).toEqual([
      'ILTAX_OUT_BASE',
    ]);
  });

  test('tax_tags references name the tag each formula reads', () => {
    for (const expression of byEngine('tax_tags')) {
      expect(expression.references.tags).toEqual([expression.formula.trim().replace(/^-/, '')]);
      expect(expression.references.lineCodes).toEqual([]);
    }
    const tags = new Set(expressions.flatMap((expression) => expression.references.tags));
    expect(tags.size).toBe(11);
    const bundleTags = new Set(IL_TAX_TAG_NAMES);
    expect([...tags].filter((tag) => !bundleTags.has(tag)).sort()).toEqual(['VAT Inputs 17%']);
  });

  test('Hebrew line names are kept next to the English source', () => {
    const exempt = IL_TAX_REPORT.lines.find((line) => line.code === 'ILTAX_OUT_BASE_exempt');
    expect(exempt?.name).toEqual({
      en_US: 'VAT Exempt Sales (BASE)',
      he_IL: 'הכנסות פטורות ממע"מ',
    });
    const due = IL_TAX_REPORT.lines.find((line) => line.code === 'ILTAX_VAT_DUE');
    expect(due?.name).toEqual({ en_US: 'VAT DUE', he_IL: 'מע"מ לתשלום' });
  });
});
