/**
 * One-off generator for the Finland (l10n_fi) VAT report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) report XML and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-fi/generate/report.ts
 *
 * ODOO_OLD_DIR defaults to ../odoo-old next to the repository root.
 *
 * Source: addons/l10n_fi/data/account_tax_report_line.xml.
 *
 * Sequences reproduce Odoo's XML loader auto_sequence counter
 * (odoo/tools/convert.py:472-475, :628, :661-666): one counter per <odoo>
 * element, +10 for every record whose model has a sequence field and whose
 * XML does not set one. account.report.expression has no sequence field in
 * Odoo 20, so only the report, its column and its lines consume the counter.
 *
 * hierarchy_level and foldability reproduce the stored computes
 * (addons/account/models/account_report.py:468-475, :489-503) for this data:
 * root lines are level 1, a child adds 2, and with no groupby set a line with
 * children is always_unfolded, a line with an aggregation/external expression
 * is never_unfolded, and any other line is always_unfolded; an explicit XML
 * foldability wins.
 *
 * The aggregation_formula / tax_tags_formula shortcuts create a 'balance'
 * expression through their inverse (:581-586, :595-645). Aggregation shortcut
 * expressions are recorded with a null xmlid.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { readOdooRecords, type RawRecord } from './odoo-records';
import { parseXml } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooRoot, 'addons/l10n_fi/data/account_tax_report_line.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');
const ODOO_COMMIT = '67611077d3ee';

const SEQUENCE_MODELS = new Set(['account.report', 'account.report.column', 'account.report.line']);

interface TranslatedText {
  en_US?: string;
  fi_FI?: string;
}

function translated(record: RawRecord, base: string, locale: string): TranslatedText {
  const out: TranslatedText = {};
  const en = record.fields.get(base)?.text;
  const fi = record.fields.get(locale)?.text;
  if (en) out.en_US = en;
  if (fi) out.fi_FI = fi;
  return out;
}

interface ReportReferences {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

interface ReportExpression {
  xmlid: string | null;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: ReportReferences;
}

interface ReportLine {
  xmlid: string;
  code: string | null;
  name: TranslatedText;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: string;
  expressions: ReportExpression[];
}

interface ReportColumn {
  xmlid: string;
  sequence: number;
  name: TranslatedText;
  expressionLabel: string;
}

function referencesOf(engine: string, formula: string): ReportReferences {
  const references: ReportReferences = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') {
    const tag = formula.replace(/^-+/, '').trim();
    if (tag) references.tags.push(tag);
  } else if (engine === 'aggregation') {
    const cleaned = formula.replace(/[\s()]/g, '');
    for (const term of cleaned.split(/[-+/*]/)) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const [lineCode] = term.split('.');
      if (lineCode && !references.lineCodes.includes(lineCode)) references.lineCodes.push(lineCode);
    }
  }
  return references;
}

function expressionOf(record: RawRecord): ReportExpression {
  const engine = record.fields.get('engine')?.text ?? '';
  const formula = record.fields.get('formula')?.text ?? '';
  return {
    xmlid: record.id,
    label: record.fields.get('label')?.text ?? '',
    engine,
    formula,
    subformula: record.fields.get('subformula')?.text ?? null,
    dateScope: record.fields.get('date_scope')?.text ?? 'strict_range',
    carryoverTarget: record.fields.get('carryover_target')?.text ?? null,
    references: referencesOf(engine, formula),
  };
}

function shortcutExpression(engine: string, formula: string): ReportExpression {
  return {
    xmlid: null,
    label: 'balance',
    engine,
    formula,
    subformula: null,
    dateScope: 'strict_range',
    carryoverTarget: null,
    references: referencesOf(engine, formula),
  };
}

const records = readOdooRecords(parseXml(await Bun.file(sourceFile).text()), SEQUENCE_MODELS);
if (records.length === 0) throw new Error('no records in the report XML');

const reportRecord = records.find((r) => r.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record');

const columnRecords = records.filter((r) => r.model === 'account.report.column');
const lineRecords = records.filter((r) => r.model === 'account.report.line');
const expressionRecords = records.filter((r) => r.model === 'account.report.expression');

function parentOf(record: RawRecord): RawRecord | null {
  for (const candidate of lineRecords) {
    for (const field of candidate.fields.values()) {
      if (field.records?.includes(record)) return candidate;
    }
  }
  return null;
}

const lines: ReportLine[] = lineRecords.map((record) => {
  const explicitFoldability = record.fields.get('foldability')?.text;
  const expressions: ReportExpression[] = [];
  for (const field of record.fields.values()) {
    for (const nested of field.records ?? []) {
      if (nested.model === 'account.report.expression') expressions.push(expressionOf(nested));
    }
  }
  const aggregationFormula = record.fields.get('aggregation_formula')?.text;
  if (aggregationFormula) expressions.push(shortcutExpression('aggregation', aggregationFormula));
  const taxTagsFormula = record.fields.get('tax_tags_formula')?.text;
  if (taxTagsFormula) expressions.push(shortcutExpression('tax_tags', taxTagsFormula));
  return {
    xmlid: record.id,
    code: record.fields.get('code')?.text ?? null,
    name: translated(record, 'name', 'name@fi'),
    hierarchyLevel: 0,
    parentXmlid: parentOf(record)?.id ?? null,
    sequence: record.sequence ?? 0,
    foldability: explicitFoldability ?? '',
    expressions,
  };
});

const linesByXmlid = new Map(lines.map((line) => [line.xmlid, line]));
const childrenByParent = new Map<string, ReportLine[]>();
for (const line of lines) {
  if (!line.parentXmlid) continue;
  const siblings = childrenByParent.get(line.parentXmlid) ?? [];
  siblings.push(line);
  childrenByParent.set(line.parentXmlid, siblings);
}
for (const line of lines) {
  const parent = line.parentXmlid ? linesByXmlid.get(line.parentXmlid) : null;
  line.hierarchyLevel = parent ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2) : 1;
  if (line.foldability) continue;
  const hasChildren = (childrenByParent.get(line.xmlid) ?? []).length > 0;
  const hasAggregation = line.expressions.some(
    (e) => e.engine === 'aggregation' || e.engine === 'external',
  );
  line.foldability = hasChildren
    ? 'always_unfolded'
    : hasAggregation
      ? 'never_unfolded'
      : 'always_unfolded';
}

const columns: ReportColumn[] = columnRecords.map((record) => ({
  xmlid: record.id,
  sequence: record.sequence ?? 0,
  name: translated(record, 'name', 'name@fi'),
  expressionLabel: record.fields.get('expression_label')?.text ?? '',
}));

const report = {
  xmlid: reportRecord.id,
  name: translated(reportRecord, 'name', 'name@fi'),
  rootReportRef: reportRecord.fields.get('root_report_id')?.ref ?? null,
  countryRef: reportRecord.fields.get('country_id')?.ref ?? null,
  sequence: reportRecord.sequence ?? 0,
  allowForeignVat: reportRecord.fields.get('allow_foreign_vat')?.eval === 'True',
  availabilityCondition: reportRecord.fields.get('availability_condition')?.text ?? null,
  columns,
  lines,
};

const counts = {
  columns: columns.length,
  lines: lines.length,
  rootLines: lines.filter((l) => l.parentXmlid === null).length,
  expressions: lines.reduce((sum, l) => sum + l.expressions.length, 0),
  explicitExpressions: expressionRecords.length,
  shortcutExpressions: lines.reduce(
    (sum, l) => sum + l.expressions.filter((e) => e.xmlid === null).length,
    0,
  ),
  taxTagReferences: new Set(lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags)))
    .size,
  lineCodeReferences: new Set(
    lines.flatMap((l) => l.expressions.flatMap((e) => e.references.lineCodes)),
  ).size,
};

const expected: Record<keyof typeof counts, number> = {
  columns: 1,
  lines: 23,
  rootLines: 16,
  expressions: 25,
  explicitExpressions: 21,
  shortcutExpressions: 4,
  taxTagReferences: 20,
  lineCodeReferences: 13,
};

process.stdout.write(`${JSON.stringify(counts, null, 2)}\n`);
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_fi',
    odooCommit: ODOO_COMMIT,
    source: 'data/account_tax_report_line.xml',
  },
  counts,
  report,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n`);
