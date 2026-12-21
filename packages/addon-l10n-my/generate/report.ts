/**
 * One-off generator for the Malaysia SST-02 tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_my tax report XML and
 * emits lib/report.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-my/generate/report.ts
 *
 * Source: addons/l10n_my/data/account_tax_report_data.xml (640 lines):
 * two account.report records, their columns, and the nested line/expression
 * tree.
 *
 * Sequence reproduces the XML loader's auto_sequence counter
 * (odoo/tools/convert.py:628, :661-665): the root sets auto_sequence="1", and
 * every record of a model having a sequence field takes the next value of one
 * counter shared across models, in document (depth-first pre-order) order,
 * unless the XML sets sequence itself. Foldability reproduces
 * _compute_foldability (addons/account/models/account_report.py:490-502) with
 * no groupby set on this report.
 *
 * Format the emitted JSON with `bun fmt` before committing it.
 */
import { resolve } from 'node:path';

import { parseXml, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_my/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report.json');

interface Field {
  readonly name: string;
  readonly value: string;
  readonly records: readonly XmlElement[];
}

function fieldsOf(record: XmlElement): Map<string, Field> {
  const out = new Map<string, Field>();
  for (const child of record.children) {
    if (typeof child === 'string' || child.tag !== 'field') continue;
    const name = child.attrs['name'] ?? '';
    const records: XmlElement[] = [];
    let value = '';
    for (const node of child.children) {
      if (typeof node === 'string') value += node;
      else if (node.tag === 'record') records.push(node);
    }
    // A field's value is its text, or the ref/eval attribute for relational
    // and evaluated fields (odoo/tools/convert.py:_tag_record field parsing).
    const resolved = value.trim() || child.attrs['ref'] || child.attrs['eval'] || '';
    out.set(name, { name, value: resolved, records });
  }
  return out;
}

const isRecord = (node: XmlNode): node is XmlElement =>
  typeof node !== 'string' && node.tag === 'record';

type XmlNode = XmlElement | string;

const root = parseXml(await Bun.file(sourceFile).text());

// Document order (depth-first pre-order) = record creation order in convert.py.
const recordElements: XmlElement[] = [];
const visit = (element: XmlElement): void => {
  for (const child of element.children) {
    if (typeof child === 'string') continue;
    if (child.tag === 'record') recordElements.push(child);
    visit(child);
  }
};
visit(root);

const SEQUENCED_MODELS: ReadonlySet<string> = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
  'account.report.expression',
]);

const sequenceOf = new Map<XmlElement, number>();
let counter = 0;
for (const record of recordElements) {
  const model = record.attrs['model'] ?? '';
  const explicit = fieldsOf(record).get('sequence')?.value;
  if (explicit) {
    sequenceOf.set(record, Number(explicit));
  } else if (SEQUENCED_MODELS.has(model)) {
    counter += 10;
    sequenceOf.set(record, counter);
  }
}

const sequence = (record: XmlElement): number => {
  const found = sequenceOf.get(record);
  if (found === undefined)
    throw new Error(`missing sequence for ${record.attrs['id'] ?? record.attrs['model']}`);
  return found;
};

interface TranslatedText {
  readonly en_US?: string;
  readonly ms_MY?: string;
}

function translated(fields: Map<string, Field>, name: string): TranslatedText {
  const en = fields.get(name)?.value ?? '';
  const ms = fields.get(`${name}@ms_MY`)?.value ?? '';
  const out: { en_US?: string; ms_MY?: string } = {};
  if (en) out.en_US = en;
  if (ms) out.ms_MY = ms;
  return out;
}

interface ReportReferences {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

function referencesOf(engine: string, formula: string): ReportReferences {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  if (engine === 'tax_tags') {
    // _get_tax_tags_domain: one tag name, optional leading '-' and whitespace.
    const name = formula.trim().replace(/^-/, '').trim();
    if (name) tags.push(name);
  } else if (engine === 'aggregation') {
    // _get_aggregation_terms_details reads line_code.expression_label terms.
    for (const match of formula.matchAll(
      /([A-Za-z0-9_]+)\.(?:balance|sub_balance)_[A-Za-z0-9_]+/g,
    )) {
      const code = match[1] as string;
      if (!lineCodes.includes(code)) lineCodes.push(code);
    }
  }
  return { tags, lineCodes, accountCodes: [] };
}

interface ReportExpression {
  readonly xmlid: string;
  readonly sequence: number;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: ReportReferences;
}

function buildExpression(record: XmlElement): ReportExpression {
  const fields = fieldsOf(record);
  const engine = fields.get('engine')?.value ?? '';
  const formula = fields.get('formula')?.value ?? '';
  return {
    xmlid: record.attrs['id'] ?? '',
    sequence: sequence(record),
    label: fields.get('label')?.value ?? '',
    engine,
    formula,
    subformula: fields.get('subformula')?.value || null,
    dateScope: fields.get('date_scope')?.value || 'strict_range',
    carryoverTarget: fields.get('carryover_target')?.value || null,
    references: referencesOf(engine, formula),
  };
}

type Foldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

interface ReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: Foldability;
  readonly expressions: readonly ReportExpression[];
}

function buildLine(record: XmlElement, parentXmlid: string | null, out: ReportLine[]): void {
  const fields = fieldsOf(record);
  const expressions = (fields.get('expression_ids')?.records ?? []).map(buildExpression);
  const children = fields.get('children_ids')?.records ?? [];
  const hasGroupby = false; // no groupby field in this report's XML
  const foldability: Foldability = children.length
    ? 'always_unfolded'
    : expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')
      ? 'never_unfolded'
      : hasGroupby
        ? 'foldable'
        : 'always_unfolded';
  const line: ReportLine = {
    xmlid: record.attrs['id'] ?? '',
    code: fields.get('code')?.value ?? '',
    name: translated(fields, 'name'),
    hierarchyLevel: Number(fields.get('hierarchy_level')?.value ?? '0'),
    parentXmlid,
    sequence: sequence(record),
    foldability,
    expressions,
  };
  out.push(line);
  for (const child of children) buildLine(child, line.xmlid, out);
}

interface ReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

interface TaxReport {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly ReportColumn[];
  readonly lines: readonly ReportLine[];
}

const reports: TaxReport[] = [];
for (const node of root.children) {
  if (!isRecord(node) || node.attrs['model'] !== 'account.report') continue;
  const fields = fieldsOf(node);
  const lines: ReportLine[] = [];
  for (const lineRecord of fields.get('line_ids')?.records ?? [])
    buildLine(lineRecord, null, lines);
  reports.push({
    xmlid: node.attrs['id'] ?? '',
    name: translated(fields, 'name'),
    countryRef: fields.get('country_id')?.value || null,
    rootReportRef: fields.get('root_report_id')?.value || null,
    allowForeignVat: fields.get('allow_foreign_vat')?.value === 'True',
    availabilityCondition: fields.get('availability_condition')?.value || null,
    sequence: sequence(node),
    columns: (fields.get('column_ids')?.records ?? []).map((column) => ({
      xmlid: column.attrs['id'] ?? '',
      sequence: sequence(column),
      name: translated(fieldsOf(column), 'name'),
      expressionLabel: fieldsOf(column).get('expression_label')?.value ?? '',
      // account.report.column.figure_type default (account_report.py:1051).
      figureType: fieldsOf(column).get('figure_type')?.value || 'monetary',
    })),
    lines,
  });
}

const allExpressions = reports.flatMap((report) =>
  report.lines.flatMap((line) => line.expressions),
);
const counts = {
  reports: reports.length,
  columns: reports.reduce((n, report) => n + report.columns.length, 0),
  lines: reports.reduce((n, report) => n + report.lines.length, 0),
  expressions: allExpressions.length,
  taxTagReferences: allExpressions.reduce((n, e) => n + e.references.tags.length, 0),
  aggregationLineReferences: allExpressions.reduce((n, e) => n + e.references.lineCodes.length, 0),
};

const expected = {
  reports: 2,
  columns: 6,
  lines: 43,
  expressions: 47,
} as const;
for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const reportBundle = {
  provenance: {
    module: 'l10n_my',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  reports,
};

await Bun.write(outFile, `${JSON.stringify(reportBundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
