/**
 * One-off generator for the Canada tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ca tax report XML and
 * emits lib/report.json. Run from the repository root:
 *
 *   ODOO_L10N_CA_REF=/path/to/odoo-old/addons/l10n_ca \
 *     bun run packages/addon-l10n-ca/generate/report.ts
 *
 * Provenance: addons/l10n_ca/data/tax_report.xml (5 reports: GST/HST, PST BC,
 * PST MB, QST, PST SK).
 *
 * The file is loaded by ir.model.data with `auto_sequence="1"`, so every
 * record gets the Odoo XML loader's sequence: 10, 20, ... in document order
 * for models that have a sequence field (odoo/tools/convert.py:472-475,
 * 661-665). Records are nested in relational fields (column_ids, line_ids,
 * children_ids, expression_ids); they are flattened here and linked by xmlid.
 */
import { resolve } from 'node:path';

import { childrenOf, parseXml, recordsOf, textOf, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = process.env.ODOO_L10N_CA_REF ?? resolve(repoRoot, '../odoo-old/addons/l10n_ca');
const outFile = resolve(generatorDir, '../lib/report.json');

const source = await Bun.file(resolve(l10nDir, 'data/tax_report.xml')).text();
const root = parseXml(source);
const records = recordsOf(root);

// Only models that declare a sequence field get the loader's auto sequence.
const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);
const sequenceOf = new Map<XmlElement, number>();
let autoSequence = 0;
for (const record of records) {
  if (!SEQUENCED_MODELS.has(record.attrs['model'] ?? '')) continue;
  autoSequence += 10;
  sequenceOf.set(record, autoSequence);
}

function fieldElement(record: XmlElement, name: string): XmlElement | null {
  return childrenOf(record, 'field').find((field) => field.attrs['name'] === name) ?? null;
}

function textField(record: XmlElement, name: string): string | null {
  const field = fieldElement(record, name);
  return field ? textOf(field) || null : null;
}

function refField(record: XmlElement, name: string): string | null {
  return fieldElement(record, name)?.attrs['ref'] ?? null;
}

function evalField(record: XmlElement, name: string): string | boolean | number | null {
  const raw = fieldElement(record, name)?.attrs['eval'];
  if (raw === undefined) return null;
  if (raw === 'True') return true;
  if (raw === 'False') return false;
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) return Number(raw);
  return raw;
}

function translatedField(record: XmlElement, name: string): { en_US?: string; fr?: string } {
  const text: { en_US?: string; fr?: string } = {};
  const base = textField(record, name);
  const fr = textField(record, `${name}@fr`);
  if (base) text.en_US = base;
  if (fr) text.fr = fr;
  return text;
}

function nestedRecords(record: XmlElement, field: string): XmlElement[] {
  const element = fieldElement(record, field);
  return element ? childrenOf(element, 'record') : [];
}

interface ReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
}

interface ReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: { en_US?: string; fr?: string };
  readonly hierarchyLevel: number | null;
  readonly parentXmlid: string | null;
  readonly aggregationFormula: string | null;
  readonly sequence: number;
  readonly expressions: readonly ReportExpression[];
}

function expressionNode(record: XmlElement): ReportExpression {
  const xmlid = record.attrs['id'] as string;
  return {
    xmlid,
    label: textField(record, 'label') ?? '',
    engine: textField(record, 'engine') ?? '',
    formula: textField(record, 'formula') ?? '',
    subformula: textField(record, 'subformula'),
  };
}

/** A line and its children_ids descendants, flattened with parent xmlids. */
function lineNodes(record: XmlElement, parentXmlid: string | null): ReportLine[] {
  const xmlid = record.attrs['id'] as string;
  const hierarchy = textField(record, 'hierarchy_level');
  const line: ReportLine = {
    xmlid,
    code: textField(record, 'code'),
    name: translatedField(record, 'name'),
    hierarchyLevel: hierarchy === null ? null : Number(hierarchy),
    parentXmlid,
    aggregationFormula: textField(record, 'aggregation_formula'),
    sequence: sequenceOf.get(record) as number,
    expressions: nestedRecords(record, 'expression_ids').map(expressionNode),
  };
  const children = nestedRecords(record, 'children_ids').flatMap((child) =>
    lineNodes(child, xmlid),
  );
  return [line, ...children];
}

interface ReportColumn {
  readonly xmlid: string;
  readonly name: { en_US?: string; fr?: string };
  readonly expressionLabel: string;
  readonly sequence: number;
}

const reports = records
  .filter((record) => record.attrs['model'] === 'account.report')
  .map((record) => {
    const xmlid = record.attrs['id'] as string;
    return {
      xmlid,
      name: translatedField(record, 'name'),
      rootReportXmlid: refField(record, 'root_report_id'),
      countryCode: refField(record, 'country_id')?.split('.').pop()?.toUpperCase() ?? null,
      allowForeignVat: evalField(record, 'allow_foreign_vat') === true,
      availabilityCondition: textField(record, 'availability_condition'),
      sequence: sequenceOf.get(record) as number,
      columns: nestedRecords(record, 'column_ids').map((column): ReportColumn => ({
        xmlid: column.attrs['id'] as string,
        name: translatedField(column, 'name'),
        expressionLabel: textField(column, 'expression_label') ?? '',
        sequence: sequenceOf.get(column) as number,
      })),
      lines: nestedRecords(record, 'line_ids').flatMap((line) => lineNodes(line, null)),
    };
  });

const allLines = reports.flatMap((report) => report.lines);
const allExpressions = allLines.flatMap((line) => line.expressions);
const taxTagFormulas = allExpressions.filter((expression) => expression.engine === 'tax_tags');
const aggregationExpressions = allExpressions.filter(
  (expression) => expression.engine === 'aggregation',
);
const externalExpressions = allExpressions.filter((expression) => expression.engine === 'external');

const taxTagNames = new Set<string>();
for (const expression of taxTagFormulas) {
  for (const tag of expression.formula.replace(/^-/, '').split('+')) {
    const name = tag.trim();
    if (name) taxTagNames.add(name);
  }
}

const aggregationFormulaLines = allLines.filter((line) => line.aggregationFormula !== null);

const counts = {
  reports: reports.length,
  columns: reports.reduce((sum, report) => sum + report.columns.length, 0),
  lines: allLines.length,
  expressions: allExpressions.length,
  taxTagExpressions: taxTagFormulas.length,
  aggregationExpressions: aggregationExpressions.length,
  externalExpressions: externalExpressions.length,
  aggregationFormulaLines: aggregationFormulaLines.length,
  taxTagNames: taxTagNames.size,
};

const expected: Record<keyof typeof counts, number> = {
  reports: 5,
  columns: 6,
  lines: 67,
  expressions: 64,
  taxTagExpressions: 39,
  aggregationExpressions: 23,
  externalExpressions: 2,
  aggregationFormulaLines: 16,
  taxTagNames: 39,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const report = {
  provenance: {
    module: 'l10n_ca',
    odooCommit: '67611077d3ee',
    source: 'data/tax_report.xml',
    autoSequence: true,
  },
  counts,
  reports,
};

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
