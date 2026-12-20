/**
 * One-off generator for the Denmark VAT report structure
 * (l10n_dk/data/account_tax_report_data.xml, 248 lines).
 *
 * Run from the repository root:
 *
 *   bun run packages/addon-l10n-dk/generate/report.ts
 *
 * The XML sets no sequence: `sequence` reproduces Odoo's XML loader
 * auto_sequence counter (odoo/tools/convert.py), shared across every record of
 * a model with a sequence field in document order, starting at 10 with step 10.
 * `foldability` reproduces _compute_foldability (account_report.py): children
 * => always_unfolded, else aggregation/external => never_unfolded, else
 * always_unfolded. `dateScope` and column `figureType` are the XML value or the
 * model default (strict_range, monetary).
 *
 * `references` records what each verbatim formula reads: tax_tags formulas
 * name a tax tag (optional leading '-' and whitespace normalized), aggregation
 * formulas are sums of line_code.expression_label terms, account_codes formulas
 * name account code prefixes (none in this file).
 */
import { resolve } from 'node:path';

import { parseXml, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_dk/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

interface RecordFields {
  readonly text: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly children: readonly XmlElement[];
}

interface FlatRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly parentXmlid: string | null;
  readonly fields: Readonly<Record<string, RecordFields>>;
}

function flattenRecords(element: XmlElement, parentXmlid: string | null, out: FlatRecord[]): void {
  for (const child of element.children) {
    if (child.tag !== 'record') {
      flattenRecords(child, parentXmlid, out);
      continue;
    }
    const xmlid = child.attrs['id'] ?? '';
    const model = child.attrs['model'] ?? '';
    const fields: Record<string, RecordFields> = {};
    for (const field of child.children) {
      if (field.tag !== 'field' || !field.attrs['name']) continue;
      fields[field.attrs['name'] as string] = {
        text: field.text.trim(),
        attrs: field.attrs,
        children: field.children,
      };
    }
    out.push({ xmlid, model, parentXmlid, fields });
    flattenRecords(child, xmlid, out);
  }
}

function translatedName(record: FlatRecord, daField: string): { en_US?: string; da_DK?: string } {
  const en = record.fields['name']?.text ?? '';
  const da = record.fields[daField]?.text ?? '';
  const out: { en_US?: string; da_DK?: string } = {};
  if (en) out.en_US = en;
  if (da) out.da_DK = da;
  return out;
}

const text = await Bun.file(sourceFile).text();
const root = parseXml(text);
const records: FlatRecord[] = [];
flattenRecords(root, null, records);

// Odoo auto_sequence: one counter across sequenced models in document order.
const SEQUENCED = new Set(['account.report', 'account.report.column', 'account.report.line']);
let autoSequence = 0;
const sequenceByXmlid = new Map<string, number>();
for (const record of records) {
  if (!SEQUENCED.has(record.model)) continue;
  if (record.fields['sequence']) {
    sequenceByXmlid.set(record.xmlid, Number(record.fields['sequence'].text));
    continue;
  }
  autoSequence += 10;
  sequenceByXmlid.set(record.xmlid, autoSequence);
}

const reportRecord = records.find((r) => r.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record');

const lineRecords = records.filter((r) => r.model === 'account.report.line');
const lineXmlids = new Set(lineRecords.map((l) => l.xmlid));
const expressionRecords = records.filter((r) => r.model === 'account.report.expression');

function referencesOf(
  engine: string,
  formula: string,
): { tags: string[]; lineCodes: string[]; accountCodes: string[] } {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  const accountCodes: string[] = [];
  if (engine === 'tax_tags') {
    const name = formula.replace(/^-/, '').trim();
    if (name) tags.push(name);
  } else if (engine === 'aggregation') {
    for (const term of formula.split(/[+-]/)) {
      const match = /^\s*([\w.]+)\.\w+\s*$/.exec(term);
      if (match) lineCodes.push(match[1] as string);
    }
  } else if (engine === 'account_codes') {
    for (const term of formula.split(/[+-]/)) {
      const code = term.trim();
      if (code) accountCodes.push(code);
    }
  }
  return { tags, lineCodes, accountCodes };
}

function foldability(record: FlatRecord): string {
  const hasChildren = lineRecords.some((l) => l.parentXmlid === record.xmlid);
  if (hasChildren) return 'always_unfolded';
  const engines = expressionRecords
    .filter((e) => e.parentXmlid === record.xmlid)
    .map((e) => e.fields['engine']?.text ?? '');
  return engines.some((engine) => engine === 'aggregation' || engine === 'external')
    ? 'never_unfolded'
    : 'always_unfolded';
}

for (const line of lineRecords) {
  if (
    line.parentXmlid !== null &&
    !lineXmlids.has(line.parentXmlid) &&
    line.parentXmlid !== reportRecord.xmlid
  ) {
    throw new Error(`line ${line.xmlid} has unknown parent ${line.parentXmlid}`);
  }
}

const report = {
  xmlid: reportRecord.xmlid,
  name: translatedName(reportRecord, 'name@da_DK'),
  rootReportRef: reportRecord.fields['root_report_id']?.attrs['ref'] ?? null,
  countryRef: reportRecord.fields['country_id']?.attrs['ref'] ?? null,
  allowForeignVat: reportRecord.fields['allow_foreign_vat']?.attrs['eval'] === 'True',
  availabilityCondition: reportRecord.fields['availability_condition']?.text || null,
  sequence: sequenceByXmlid.get(reportRecord.xmlid) ?? 0,
  columns: records
    .filter((r) => r.model === 'account.report.column')
    .map((column) => ({
      xmlid: column.xmlid,
      sequence: sequenceByXmlid.get(column.xmlid) ?? 0,
      name: translatedName(column, 'name@da_DK'),
      expressionLabel: column.fields['expression_label']?.text ?? '',
      // account_report.py:1051: default 'monetary', required.
      figureType: column.fields['figure_type']?.text || 'monetary',
    })),
  lines: lineRecords.map((line) => {
    const code = line.fields['code']?.text || null;
    const parentXmlid = line.parentXmlid === reportRecord.xmlid ? null : line.parentXmlid;
    return {
      xmlid: line.xmlid,
      code,
      name: translatedName(line, 'name@da_DK'),
      hierarchyLevel: Number(line.fields['hierarchy_level']?.text ?? '0'),
      parentXmlid,
      sequence: sequenceByXmlid.get(line.xmlid) ?? 0,
      foldability: foldability(line),
      // A group line sums other lines through aggregation_formula; its terms
      // are line_code.expression_label, read here as the line codes.
      aggregationFormula: line.fields['aggregation_formula']?.text || null,
      aggregationLineCodes: line.fields['aggregation_formula']
        ? referencesOf('aggregation', line.fields['aggregation_formula'].text).lineCodes
        : [],
      expressions: expressionRecords
        .filter((e) => e.parentXmlid === line.xmlid)
        .map((expression) => {
          const engine = expression.fields['engine']?.text ?? '';
          const formula = expression.fields['formula']?.text ?? '';
          return {
            xmlid: expression.xmlid,
            label: expression.fields['label']?.text ?? '',
            engine,
            formula,
            subformula: expression.fields['subformula']?.text || null,
            // account_report.py:694-704: required, default strict_range.
            dateScope: expression.fields['date_scope']?.text || 'strict_range',
            carryoverTarget: expression.fields['carryover_target']?.text || null,
            references: referencesOf(engine, formula),
          };
        }),
    };
  }),
};

// Self-verification against the source document.
if (report.lines.length !== 21) throw new Error(`line count drift: ${report.lines.length}`);
if (report.columns.length !== 1) throw new Error(`column count drift: ${report.columns.length}`);
if (expressionRecords.length !== 17)
  throw new Error(`expression count drift: ${expressionRecords.length}`);
const allTags = new Set(
  report.lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags)),
);
const allCodes = new Set([
  ...report.lines.flatMap((l) => l.aggregationLineCodes),
  ...report.lines.flatMap((l) => l.expressions.flatMap((e) => e.references.lineCodes)),
]);
for (const code of allCodes) {
  const target = report.lines.find((l) => l.code === code);
  if (!target) throw new Error(`aggregation references unknown line code ${code}`);
}

const bundle = {
  provenance: {
    module: 'l10n_dk',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts: {
    report: 1,
    columns: report.columns.length,
    lines: report.lines.length,
    expressions: expressionRecords.length,
    taxTagNames: allTags.size,
    aggregationLineCodes: allCodes.size,
  },
  report,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(bundle.counts, null, 2)}\n`);
