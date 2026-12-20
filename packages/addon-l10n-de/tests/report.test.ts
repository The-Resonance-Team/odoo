import { describe, expect, test } from 'bun:test';

import {
  DE_ACCOUNT_TAGS,
  DE_TAX_REPORT,
  deReportAggregatedLineCodes,
  deReportTaxTagNames,
  withDinHeaderSpacing,
} from '@odoo/addon-l10n-de';

describe('German tax report structure (pinned odoo-old 67611077d3ee)', () => {
  test('the report header matches account_account_tags_data.xml', () => {
    expect(DE_TAX_REPORT.xmlid).toBe('tax_report');
    expect(DE_TAX_REPORT.name).toEqual({ en_US: 'Tax Report', de_DE: 'Steuerbericht' });
    expect(DE_TAX_REPORT.countryXmlid).toBe('base.de');
    expect(DE_TAX_REPORT.rootReportXmlid).toBe('account.generic_tax_report');
    expect(DE_TAX_REPORT.allowForeignVat).toBe(true);
    expect(DE_TAX_REPORT.availabilityCondition).toBe('country');
    expect(DE_TAX_REPORT.sequence).toBe(10);
  });

  test('the two columns are base and tax, sequenced 20 and 30', () => {
    expect(DE_TAX_REPORT.columns).toEqual([
      {
        xmlid: 'tax_report_base',
        sequence: 20,
        name: { en_US: 'Base', de_DE: 'Steuerpflichtiger Umsatz' },
        expressionLabel: 'base',
      },
      {
        xmlid: 'tax_report_tax',
        sequence: 30,
        name: { en_US: 'Tax', de_DE: 'Umsatzsteuer' },
        expressionLabel: 'tax',
      },
    ]);
  });

  test('49 lines follow the shared auto-sequence, 40 to 520', () => {
    expect(DE_TAX_REPORT.lines).toHaveLength(49);
    expect(DE_TAX_REPORT.lines[0]?.sequence).toBe(40);
    expect(DE_TAX_REPORT.lines[48]?.sequence).toBe(520);
    expect(DE_TAX_REPORT.lines.map((line) => line.sequence)).toEqual(
      Array.from({ length: 49 }, (_, i) => 40 + i * 10),
    );
  });

  test('the first section is a parent of the 81 line', () => {
    const section = DE_TAX_REPORT.lines[0];
    const line81 = DE_TAX_REPORT.lines.find((line) => line.xmlid === 'tax_report_de_tag_81');
    expect(section?.xmlid).toBe('tax_report_de_section_a');
    expect(section?.parentXmlid).toBe('tax_report');
    expect(section?.hierarchyLevel).toBe(0);
    expect(line81?.parentXmlid).toBe('tax_report_de_section_a');
    expect(line81?.hierarchyLevel).toBe(1);
    expect(line81?.code).toBe('DE_81');
  });

  test('foldability follows _compute_foldability', () => {
    const count = (foldability: string): number =>
      DE_TAX_REPORT.lines.filter((line) => line.foldability === foldability).length;
    expect(count('never_unfolded')).toBe(5);
    expect(count('always_unfolded')).toBe(44);
    expect(count('foldable')).toBe(0);
    expect(
      DE_TAX_REPORT.lines
        .filter((line) => line.foldability === 'never_unfolded')
        .map((line) => line.code),
    ).toEqual(['DE_60', 'DE_LINE36', 'DE_LINE44', 'DE_LINE47', 'DE_83']);
  });

  test('76 expressions split into tax_tags, aggregation and text', () => {
    const expressions = DE_TAX_REPORT.lines.flatMap((line) => line.expressions);
    expect(expressions).toHaveLength(76);
    const byEngine = (engine: string): number =>
      expressions.filter((expression) => expression.engine === engine).length;
    expect(byEngine('tax_tags')).toBe(48);
    expect(byEngine('aggregation')).toBe(14);
    expect(byEngine('text')).toBe(14);
    expect(expressions.every((expression) => expression.dateScope === 'strict_range')).toBe(true);
    expect(expressions.every((expression) => expression.subformula === null)).toBe(true);
  });

  test('tax_tags references are the formula tag name without its sign', () => {
    const expressions = DE_TAX_REPORT.lines
      .flatMap((line) => line.expressions)
      .filter((expression) => expression.engine === 'tax_tags');
    for (const expression of expressions) {
      expect(expression.references.tags).toEqual([expression.formula.replace(/^-\s*/, '')]);
    }
  });

  test('aggregation references are every line code of the formula', () => {
    const expression = DE_TAX_REPORT.lines
      .flatMap((line) => line.expressions)
      .find(
        (candidate) =>
          candidate.formula ===
          'DE_81.base + DE_86.base + DE_87.base + DE_35.base + DE_77.base + DE_76.base',
      );
    expect(expression?.references.lineCodes).toEqual([
      'DE_81',
      'DE_86',
      'DE_87',
      'DE_35',
      'DE_77',
      'DE_76',
    ]);
  });

  test('the helper lists are the 48 referenced tags and line codes', () => {
    expect(deReportTaxTagNames()).toHaveLength(48);
    expect(deReportTaxTagNames()).toContain('81_BASE');
    expect(deReportTaxTagNames()).toContain('89_TAX');
    expect(deReportAggregatedLineCodes()).toHaveLength(39);
    expect(deReportAggregatedLineCodes()).toContain('DE_81');
  });
});

describe('account tags (account_account_tags_data.xml)', () => {
  test('73 tags: 3 tax tags with a country and 70 account tags', () => {
    expect(DE_ACCOUNT_TAGS).toHaveLength(73);
    const taxTags = DE_ACCOUNT_TAGS.filter((tag) => tag.applicability === 'taxes');
    const accountTags = DE_ACCOUNT_TAGS.filter((tag) => tag.applicability === 'accounts');
    expect(taxTags).toHaveLength(3);
    expect(accountTags).toHaveLength(70);
    expect(taxTags.every((tag) => tag.countryXmlid === 'base.de')).toBe(true);
    expect(accountTags.every((tag) => tag.countryXmlid === null)).toBe(true);
  });

  test('a balance-sheet tag keeps its German name', () => {
    expect(DE_ACCOUNT_TAGS.find((tag) => tag.xmlid === 'tag_de_asset_bs_B_II_4')).toEqual({
      xmlid: 'tag_de_asset_bs_B_II_4',
      name: {
        en_US: 'Balance sheet active: B II 4-Other active',
        de_DE: 'Bilanz-Aktiva: B II 4-Sonstige Vermögensgegenstände',
      },
      applicability: 'accounts',
      countryXmlid: null,
    });
  });
});

describe('withDinHeaderSpacing (l10n_de ir_actions_report.py:4-10)', () => {
  test('adds the paperformat header spacing to the context', () => {
    expect(withDinHeaderSpacing({ docids: [1] }, 40)).toEqual({
      docids: [1],
      din_header_spacing: 40,
    });
  });

  test('overwrites an existing value', () => {
    expect(withDinHeaderSpacing({ din_header_spacing: 10 }, 40).din_header_spacing).toBe(40);
  });
});
