/**
 * One-off generator for the Sweden Skatterapport structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_se/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-se/generate/report.ts
 *
 * The XML sets auto_sequence="1", so `sequence` reproduces the XML loader's
 * per-model counter (report 10, the column 20, lines 30.. in document order;
 * odoo/tools/convert.py:473, :662-666). `foldability` reproduces
 * _compute_foldability (account_report.py:490-502). The ten
 * `aggregation_formula` line shortcuts are kept as a line field: their inverse
 * creates one 'balance' aggregation expression per line at load time
 * (account_report.py:581-615), which the bundle records as
 * `aggregationLineCodes` instead of inventing an XML id.
 *
 * The emitted JSON is repo-formatted: run `bun fmt` after regenerating.
 */
import { resolve } from 'node:path';

import { flattenRecords, parseOdooXml, type XmlRecord } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldDir = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const xmlPath = resolve(odooOldDir, 'addons/l10n_se/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

type FieldMap = Record<string, { kind: string; value: string }>;

const text = (fields: FieldMap, name: string): string => fields[name]?.value ?? '';
const ref = (fields: FieldMap, name: string): string | null => {
  const field = fields[name];
  return field && field.kind === 'ref' ? field.value : null;
};
const boolValue = (fields: FieldMap, name: string): boolean => text(fields, name) === 'True';

const TAX_TAG_TERM = /[+-]?\s*([A-Za-z0-9_]+)/g;
const AGGREGATION_TERM = /[+-]?\s*([A-Za-z0-9_]+)(?:\.[A-Za-z0-9_]+)?/g;

function taxTagReferences(formula: string): string[] {
  const tags: string[] = [];
  for (const match of formula.matchAll(TAX_TAG_TERM)) {
    const tag = match[1] as string;
    if (!tags.includes(tag)) tags.push(tag);
  }
  return tags;
}

function aggregationReferences(formula: string): string[] {
  const codes: string[] = [];
  for (const match of formula.matchAll(AGGREGATION_TERM)) {
    const code = match[1] as string;
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

const xml = await Bun.file(xmlPath).text();
const records = flattenRecords(parseOdooXml(xml));
const byModel = (model: string): XmlRecord[] => records.filter((r) => r.model === model);

const reportRecord = byModel('account.report')[0];
if (!reportRecord) throw new Error('no account.report record');

// Parent line of every record, from the XML nesting.
const parentOf = new Map<string, XmlRecord>();
const walk = (record: XmlRecord, ancestors: readonly XmlRecord[]): void => {
  const parent = [...ancestors].reverse().find((a) => a.model === record.model);
  if (parent) parentOf.set(record.id, parent);
  for (const child of record.children) walk(child, [...ancestors, record]);
};
for (const record of parseOdooXml(xml)) walk(record, []);

const lines = byModel('account.report.line').map((record, index) => {
  const fields = record.fields as unknown as FieldMap;
  const aggregationFormula = text(fields, 'aggregation_formula') || null;
  const expressions = record.children
    .filter((child) => child.model === 'account.report.expression')
    .map((child) => {
      const ef = child.fields as unknown as FieldMap;
      const formula = text(ef, 'formula');
      return {
        xmlid: child.id,
        label: text(ef, 'label'),
        engine: text(ef, 'engine'),
        formula,
        subformula: text(ef, 'subformula') || null,
        dateScope: text(ef, 'date_scope') || 'strict_range',
        carryoverTarget: text(ef, 'carryover_target') || null,
        references: { tags: taxTagReferences(formula), lineCodes: [] as string[] },
      };
    });
  const parent = parentOf.get(record.id);
  const hasChildren = record.children.some((c) => c.model === 'account.report.line');
  const aggregates =
    aggregationFormula !== null ||
    expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external');
  return {
    xmlid: record.id,
    code: text(fields, 'code'),
    name: { en_US: text(fields, 'name') },
    hierarchyLevel: Number(text(fields, 'hierarchy_level') || '0'),
    parentXmlid: parent?.id ?? null,
    sequence: 30 + index * 10,
    foldability: hasChildren || !aggregates ? 'always_unfolded' : 'never_unfolded',
    aggregationFormula,
    aggregationLineCodes: aggregationFormula ? aggregationReferences(aggregationFormula) : [],
    expressions,
  };
});

const columns = byModel('account.report.column').map((record, index) => {
  const fields = record.fields as unknown as FieldMap;
  return {
    xmlid: record.id,
    sequence: 20 + index * 10,
    name: { en_US: text(fields, 'name') },
    expressionLabel: text(fields, 'expression_label'),
  };
});

const reportFields = reportRecord.fields as unknown as FieldMap;
const report = {
  xmlid: reportRecord.id,
  name: { en_US: text(reportFields, 'name') },
  countryRef: ref(reportFields, 'country_id'),
  rootReportRef: ref(reportFields, 'root_report_id'),
  sequence: 10,
  allowForeignVat: boolValue(reportFields, 'allow_foreign_vat'),
  availabilityCondition: text(reportFields, 'availability_condition'),
  columns,
  lines,
};

const expressions = lines.flatMap((line) => line.expressions);
const counts = {
  reports: byModel('account.report').length,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  taxTagExpressions: expressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationShortcuts: lines.filter((line) => line.aggregationFormula !== null).length,
  referencedTagNames: new Set(expressions.flatMap((e) => e.references.tags)).size,
  referencedLineCodes: new Set(lines.flatMap((line) => line.aggregationLineCodes)).size,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 1,
  lines: 38,
  expressions: 28,
  taxTagExpressions: 28,
  aggregationShortcuts: 10,
  referencedTagNames: 28,
  referencedLineCodes: 32,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const lineCodes = new Set(lines.map((line) => line.code));
for (const line of lines) {
  if (line.parentXmlid !== null && !lines.some((l) => l.xmlid === line.parentXmlid)) {
    throw new Error(`dangling parent: ${line.xmlid} -> ${line.parentXmlid}`);
  }
  for (const code of line.aggregationLineCodes) {
    if (!lineCodes.has(code))
      throw new Error(`dangling aggregation term: ${line.xmlid} -> ${code}`);
  }
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
