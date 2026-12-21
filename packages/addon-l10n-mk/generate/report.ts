/**
 * One-off generator for the North Macedonia VAT-04 tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_mk/data/tax_report.xml and emits lib/report-bundle.json. Run
 * from the repository root:
 *
 *   bun run packages/addon-l10n-mk/generate/report.ts
 *
 * The output is plain JSON.stringify; run `bun fmt` on
 * lib/report-bundle.json after regenerating.
 *
 * The XML sets no sequence: `sequence` reproduces Odoo's XML loader
 * auto_sequence counter (10, 20, ... shared across every record of a model
 * having a sequence field; odoo/tools/convert.py:628, :662-666), so the report
 * is 10, columns 20-30 and lines 40-250 in depth-first document order.
 * `hierarchyLevel` is the XML value when set and otherwise
 * _compute_hierarchy_level (account_report.py:468-475): parent 0 -> 3, any
 * other parent -> +2. `foldability` reproduces _compute_foldability
 * (account_report.py:488-502) with no groupby: children => always_unfolded,
 * else aggregation/external => never_unfolded, else always_unfolded.
 *
 * `references` records what each verbatim formula reads, following the model
 * code: tax_tags formulas name a tax tag, leading '-' stripped
 * (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
 * are sums of line_code.expression_label terms
 * (_get_aggregation_terms_details, account_report.py:969-995). External
 * formulas are opaque (they read account.report.external.value at runtime), so
 * they record no references. No account_codes formula appears.
 *
 * Set ODOO_OLD when the pinned checkout is not next to the repository root.
 */
import { resolve } from 'node:path';

import { parseXml, type XmlNode } from './xml';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env['ODOO_OLD'] ?? resolve(repoRoot, '../odoo-old');
const xmlFile = resolve(odooOld, 'addons/l10n_mk/data/tax_report.xml');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

export interface MkTranslatedText {
  readonly en_US?: string;
  readonly mk?: string;
  readonly ru?: string;
}

interface XmlField {
  readonly text: string | null;
  readonly ref: string | null;
  readonly evalValue: string | null;
  readonly records: readonly XmlRecord[];
}

interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, XmlField>;
}

const recordsIn = (node: XmlNode): XmlRecord[] =>
  node.children.filter((child) => child.tag === 'record').map(toRecord);

function toRecord(node: XmlNode): XmlRecord {
  const fields = new Map<string, XmlField>();
  for (const child of node.children) {
    if (child.tag !== 'field') continue;
    const name = child.attrs['name'];
    if (!name) continue;
    fields.set(name, {
      text: child.text.trim() || null,
      ref: child.attrs['ref'] ?? null,
      evalValue: child.attrs['eval'] ?? null,
      records: recordsIn(child),
    });
  }
  return { id: node.attrs['id'] ?? '', model: node.attrs['model'] ?? '', fields };
}

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

/** auto_sequence: one counter per file, +10 for every record of a model with a sequence field. */
function assignSequences(records: readonly XmlRecord[]): ReadonlyMap<XmlRecord, number> {
  const sequences = new Map<XmlRecord, number>();
  let counter = 0;
  const visit = (record: XmlRecord): void => {
    if (SEQUENCED_MODELS.has(record.model)) {
      counter += 10;
      sequences.set(record, counter);
    }
    for (const field of record.fields.values()) field.records.forEach(visit);
  };
  records.forEach(visit);
  return sequences;
}

function textOf(record: XmlRecord, name: string): MkTranslatedText {
  const base = record.fields.get(name)?.text;
  const mk = record.fields.get(`${name}@mk`)?.text;
  const ru = record.fields.get(`${name}@ru`)?.text;
  return {
    ...(base ? { en_US: base } : {}),
    ...(mk ? { mk } : {}),
    ...(ru ? { ru } : {}),
  };
}

function referencesOf(engine: string, formula: string) {
  if (engine === 'tax_tags') {
    return { tags: [formula.replace(/^-+/, '')], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    return { tags: [], lineCodes: aggregationLineCodes(formula), accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

/** _get_aggregation_terms_details (account_report.py:969-995), first-seen order. */
function aggregationLineCodes(formula: string): string[] {
  const codes: string[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const code = term.split('.')[0];
    if (code && !codes.includes(code)) codes.push(code);
  }
  return codes;
}

function hierarchyLevel(parentLevel: number | null): number {
  if (parentLevel === null) return 1;
  return parentLevel + (parentLevel === 0 ? 3 : 2);
}

function foldabilityOf(hasChildren: boolean, engines: readonly string[]): string {
  if (hasChildren) return 'always_unfolded';
  if (engines.some((engine) => engine === 'aggregation' || engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}

interface MkReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly references: ReturnType<typeof referencesOf>;
}

interface MkReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: MkTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly expressions: readonly MkReportExpression[];
}

function buildExpression(record: XmlRecord): MkReportExpression {
  const engine = record.fields.get('engine')?.text ?? '';
  const formula = record.fields.get('formula')?.text ?? '';
  return {
    xmlid: record.id,
    label: record.fields.get('label')?.text ?? '',
    engine,
    formula,
    subformula: record.fields.get('subformula')?.text ?? null,
    references: referencesOf(engine, formula),
  };
}

const lines: MkReportLine[] = [];

function buildLine(
  record: XmlRecord,
  parentXmlid: string | null,
  parentLevel: number | null,
  sequences: ReadonlyMap<XmlRecord, number>,
): void {
  const explicitLevel = record.fields.get('hierarchy_level')?.text;
  const level = explicitLevel ? Number(explicitLevel) : hierarchyLevel(parentLevel);
  const expressions = (record.fields.get('expression_ids')?.records ?? []).map(buildExpression);
  const children = record.fields.get('children_ids')?.records ?? [];
  lines.push({
    xmlid: record.id,
    code: record.fields.get('code')?.text ?? '',
    name: textOf(record, 'name'),
    hierarchyLevel: level,
    parentXmlid,
    sequence: sequences.get(record) ?? 0,
    foldability: foldabilityOf(
      children.length > 0,
      expressions.map((e) => e.engine),
    ),
    expressions,
  });
  for (const child of children) buildLine(child, record.id, level, sequences);
}

const root = parseXml(await Bun.file(xmlFile).text());
const odoo = root.children.find((child) => child.tag === 'odoo');
if (!odoo) throw new Error('tax_report.xml has no <odoo> root');
const records = recordsIn(odoo);
const sequences = assignSequences(records);
const reportRecord = records.find((record) => record.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record in tax_report.xml');

const columns = (reportRecord.fields.get('column_ids')?.records ?? []).map((record) => ({
  xmlid: record.id,
  sequence: sequences.get(record) ?? 0,
  name: textOf(record, 'name'),
  expressionLabel: record.fields.get('expression_label')?.text ?? '',
}));

for (const record of reportRecord.fields.get('line_ids')?.records ?? []) {
  buildLine(record, null, null, sequences);
}

const report = {
  xmlid: reportRecord.id,
  name: textOf(reportRecord, 'name'),
  countryRef: reportRecord.fields.get('country_id')?.ref ?? null,
  rootReportRef: reportRecord.fields.get('root_report_id')?.ref ?? null,
  allowForeignVat: reportRecord.fields.get('allow_foreign_vat')?.evalValue === 'True',
  availabilityCondition: reportRecord.fields.get('availability_condition')?.text ?? null,
  sequence: sequences.get(reportRecord) ?? 0,
  columns,
  lines,
};

const allExpressions = lines.flatMap((line) => line.expressions);

const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: allExpressions.length,
  taxTagsExpressions: allExpressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: allExpressions.filter((e) => e.engine === 'aggregation').length,
  externalExpressions: allExpressions.filter((e) => e.engine === 'external').length,
};

const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 2,
  lines: 22,
  expressions: 32,
  taxTagsExpressions: 27,
  aggregationExpressions: 1,
  externalExpressions: 4,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
