/**
 * One-off generator for the Slovak VAT return (DPHv25) report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_sk/data/tax_report.xml and emits lib/report-bundle.json. Run
 * from the repository root:
 *
 *   bun run packages/addon-l10n-sk/generate/report.ts
 *   bun fmt packages/addon-l10n-sk
 *
 * The XML nests account.report.line records inside `children_ids` and
 * account.report.expression records inside `expression_ids`; this generator
 * flattens both in document order and records the parent line.
 *
 * Derived values mirror the Odoo 20 model code:
 * - hierarchy_level: the XML value when set; otherwise _compute_hierarchy_level
 *   (account_report.py:470-477): parent level + (3 if parent is 0 else 2),
 *   else 1.
 * - foldability: _compute_foldability (account_report.py:490-503) with no
 *   groupby on this report: a line with children is always_unfolded, a leaf
 *   with an aggregation/external expression is never_unfolded, else
 *   always_unfolded.
 * - sequence: the XML sets none and `<odoo>` has no auto_sequence attribute,
 *   so Odoo's convert.py:628, :660-666 leaves every sequence at 0 and
 *   `_order = 'sequence, id'` falls back to document order. No sequence is
 *   emitted; the arrays are in document order.
 * - references: tax_tags formulas name a tax tag (optional leading '-',
 *   account_account_tag.py:87-95); aggregation formulas are sums of
 *   line_code.expression_label terms (account_report.py:972-995).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { childElements, parseXml, textOf, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldDir = process.env['ODOO_OLD_DIR'] ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOldDir, 'addons/l10n_sk/data/tax_report.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const ODOO_COMMIT = '67611077d3ee';

interface TranslatedText {
  en_US?: string;
  sk?: string;
}

interface Expression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  references: { tags: string[]; lineCodes: string[] };
}

interface Line {
  xmlid: string;
  code: string | null;
  name: TranslatedText;
  hierarchyLevel: number;
  parentXmlid: string | null;
  foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  aggregationFormula: string | null;
  expressions: Expression[];
}

const source = await Bun.file(sourceFile).text();
const odoo = parseXml(source);
if (odoo.name !== 'odoo') throw new Error(`unexpected root <${odoo.name}>`);

const records = childElements(odoo, 'record');

function fields(record: XmlElement): XmlElement[] {
  return childElements(record, 'field');
}

function field(record: XmlElement, name: string): XmlElement | undefined {
  return fields(record).find((f) => f.attrs['name'] === name);
}

function textField(record: XmlElement, name: string): string {
  const f = field(record, name);
  return f ? textOf(f) : '';
}

function refField(record: XmlElement, name: string): string | null {
  const f = field(record, name);
  const ref = f?.attrs['ref'];
  return ref ?? null;
}

function translated(record: XmlElement, name: string): TranslatedText {
  const text: { en_US?: string; sk?: string } = {};
  const base = textField(record, name);
  const sk = textField(record, `${name}@sk`);
  if (base) text.en_US = base;
  if (sk) text.sk = sk;
  return text;
}

function tagOf(formula: string): string {
  return formula.trim().replace(/^-/, '').trim();
}

function lineCodesOf(formula: string): string[] {
  const codes: string[] = [];
  for (const match of formula.matchAll(/([A-Za-z0-9_]+)\s*\.\s*[A-Za-z0-9_]+/g)) {
    const code = match[1] as string;
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

const reportRecord = records.find((r) => r.attrs['model'] === 'account.report');
if (!reportRecord) throw new Error('no account.report record');
const reportId = reportRecord.attrs['id'] as string;

const columns = (
  field(reportRecord, 'column_ids')
    ? childElements(field(reportRecord, 'column_ids') as XmlElement, 'record')
    : []
).map((record) => ({
  xmlid: record.attrs['id'] as string,
  name: translated(record, 'name'),
  expressionLabel: textField(record, 'expression_label'),
}));

const lines: Line[] = [];
let expressionCount = 0;

function walkLine(record: XmlElement, parent: Line | null): void {
  const xmlid = record.attrs['id'] as string;
  const explicitLevel = textField(record, 'hierarchy_level');
  const hierarchyLevel = explicitLevel
    ? Number(explicitLevel)
    : parent
      ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2)
      : 1;
  const childRecords = field(record, 'children_ids')
    ? childElements(field(record, 'children_ids') as XmlElement, 'record')
    : [];
  const expressionRecords = field(record, 'expression_ids')
    ? childElements(field(record, 'expression_ids') as XmlElement, 'record')
    : [];
  const expressions: Expression[] = expressionRecords.map((expressionRecord) => {
    expressionCount += 1;
    const engine = textField(expressionRecord, 'engine');
    const formula = textField(expressionRecord, 'formula');
    const subformula = textField(expressionRecord, 'subformula');
    return {
      xmlid: expressionRecord.attrs['id'] as string,
      label: textField(expressionRecord, 'label'),
      engine,
      formula,
      subformula: subformula || null,
      references: {
        tags: engine === 'tax_tags' ? [tagOf(formula)] : [],
        lineCodes: engine === 'aggregation' ? lineCodesOf(formula) : [],
      },
    };
  });
  const line: Line = {
    xmlid,
    code: textField(record, 'code') || null,
    name: translated(record, 'name'),
    hierarchyLevel,
    parentXmlid: parent?.xmlid ?? null,
    foldability:
      childRecords.length > 0
        ? 'always_unfolded'
        : expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')
          ? 'never_unfolded'
          : 'always_unfolded',
    aggregationFormula: field(record, 'aggregation_formula')
      ? textField(record, 'aggregation_formula') || null
      : null,
    expressions,
  };
  lines.push(line);
  for (const child of childRecords) walkLine(child, line);
}

const reportLineRecords = field(reportRecord, 'line_ids')
  ? childElements(field(reportRecord, 'line_ids') as XmlElement, 'record')
  : [];
for (const record of reportLineRecords) walkLine(record, null);

const engineCounts: Record<string, number> = {};
for (const line of lines) {
  for (const expression of line.expressions) {
    engineCounts[expression.engine] = (engineCounts[expression.engine] ?? 0) + 1;
  }
}

const counts = {
  columns: columns.length,
  lines: lines.length,
  expressions: expressionCount,
  taxTagExpressions: engineCounts['tax_tags'] ?? 0,
  aggregationExpressions: engineCounts['aggregation'] ?? 0,
  externalExpressions: engineCounts['external'] ?? 0,
};

const expected = {
  columns: 2,
  lines: 72,
  expressions: 75,
  taxTagExpressions: 58,
  aggregationExpressions: 12,
  externalExpressions: 5,
} as const;
for (const [key, value] of Object.entries(expected)) {
  const actual = (counts as Record<string, number>)[key];
  if (actual !== value) throw new Error(`count drift for ${key}: expected ${value}, got ${actual}`);
}

const bundle = {
  provenance: {
    source: 'odoo-old',
    commit: ODOO_COMMIT,
    module: 'l10n_sk',
    files: ['addons/l10n_sk/data/tax_report.xml'],
  },
  counts,
  report: {
    xmlid: reportId,
    name: translated(reportRecord, 'name'),
    countryRef: refField(reportRecord, 'country_id'),
    rootReportRef: refField(reportRecord, 'root_report_id'),
    availabilityCondition: textField(reportRecord, 'availability_condition') || null,
    columns,
    lines,
  },
};

await Bun.write(outFile, JSON.stringify(bundle, null, 2) + '\n');
process.stdout.write(JSON.stringify(counts, null, 2) + '\n');
