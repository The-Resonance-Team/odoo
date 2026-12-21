/**
 * One-off generator for the Latvia PVN VAT report structure.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_lv report data and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-lv/generate/report.ts <odoo-old root>
 *
 * Then run `bun fmt packages/addon-l10n-lv` for the repository formatter.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_lv/data/account_tax_report_data.xml (740 lines: 1
 *   account.report, 2 account.report.column, 39 account.report.line, 78
 *   account.report.expression).
 *
 * The XML root has no auto_sequence attribute, so Odoo's loader assigns no
 * sequence at all (odoo/tools/convert.py:628, :662-666): every sequence stays
 * at the Integer default 0. hierarchy_level and foldability are the stored
 * computes of account_report.py:468-475 and :489-502.
 */
import { resolve } from 'node:path';

import { lvAggregationTerms, lvTaxTagName } from '../lib/formula';
import { parseXml, type XmlElement } from './xml';

const odooRoot = process.argv[2];
if (!odooRoot) {
  throw new Error('usage: bun run packages/addon-l10n-lv/generate/report.ts <odoo-old root>');
}
const sourceFile = resolve(odooRoot, 'addons/l10n_lv/data/account_tax_report_data.xml');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

interface OdooRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: ReadonlyMap<string, XmlElement>;
}

interface TranslatedText {
  en_US?: string;
  lv_LV?: string;
}

interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

interface ReportExpression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: References;
}

interface ReportLine {
  xmlid: string;
  code: string;
  name: TranslatedText;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: string;
  expressions: ReportExpression[];
}

interface LineNode {
  readonly line: ReportLine;
  readonly children: LineNode[];
}

function recordOf(element: XmlElement): OdooRecord {
  const id = element.attrs['id'];
  const model = element.attrs['model'];
  if (!id || !model) throw new Error('record without id or model');
  const fields = new Map<string, XmlElement>();
  for (const child of element.children) {
    const name = child.attrs['name'];
    if (child.tag === 'field' && name) fields.set(name, child);
  }
  return { id, model, fields };
}

function directRecords(element: XmlElement | undefined): OdooRecord[] {
  if (!element) return [];
  return element.children.filter((child) => child.tag === 'record').map(recordOf);
}

function textOf(record: OdooRecord, name: string): string {
  return record.fields.get(name)?.text.trim() ?? '';
}

function refOf(record: OdooRecord, name: string): string | null {
  return record.fields.get(name)?.attrs['ref'] || null;
}

function translatedText(record: OdooRecord, name: string): TranslatedText {
  const res: TranslatedText = {};
  const base = textOf(record, name);
  const lv = textOf(record, `${name}@lv`);
  if (base) res.en_US = base;
  if (lv) res.lv_LV = lv;
  return res;
}

function referencesOf(engine: string, formula: string): References {
  if (engine === 'tax_tags') {
    return { tags: [lvTaxTagName(formula)], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    return {
      tags: [],
      lineCodes: [...new Set(lvAggregationTerms(formula).map((term) => term.lineCode))],
      accountCodes: [],
    };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

const document = parseXml(await Bun.file(sourceFile).text());
const topRecords = document.children.filter((child) => child.tag === 'record').map(recordOf);
const reportRecord = topRecords.find((record) => record.model === 'account.report');
if (!reportRecord || topRecords.length !== 1) {
  throw new Error('expected exactly one top-level account.report record');
}

// The root has no auto_sequence: no counter, so no sequence is ever written.
const autoSequence = document.attrs['auto_sequence'] === '1';
let sequenceCounter = 0;
function nextSequence(): number {
  if (!autoSequence) return 0;
  sequenceCounter += 10;
  return sequenceCounter;
}

function parseExpression(record: OdooRecord): ReportExpression {
  const engine = textOf(record, 'engine');
  const formula = textOf(record, 'formula');
  return {
    xmlid: record.id,
    label: textOf(record, 'label'),
    engine,
    formula,
    subformula: textOf(record, 'subformula') || null,
    dateScope: textOf(record, 'date_scope') || 'strict_range',
    carryoverTarget: textOf(record, 'carryover_target') || null,
    references: referencesOf(engine, formula),
  };
}

function parseLine(
  record: OdooRecord,
  parentXmlid: string | null,
  parentLevel: number | null,
): LineNode {
  const sequence = nextSequence();
  const hierarchyLevel = parentLevel === null ? 1 : parentLevel + (parentLevel === 0 ? 3 : 2);
  const expressions = directRecords(record.fields.get('expression_ids')).map(parseExpression);
  const childRecords = directRecords(record.fields.get('children_ids'));
  const foldability = childRecords.length
    ? 'always_unfolded'
    : expressions.some((expression) => ['aggregation', 'external'].includes(expression.engine))
      ? 'never_unfolded'
      : 'always_unfolded';
  return {
    line: {
      xmlid: record.id,
      code: textOf(record, 'code'),
      name: translatedText(record, 'name'),
      hierarchyLevel,
      parentXmlid,
      sequence,
      foldability,
      expressions,
    },
    children: childRecords.map((child) => parseLine(child, record.id, hierarchyLevel)),
  };
}

const reportSequence = nextSequence();
const columns = directRecords(reportRecord.fields.get('column_ids')).map((record) => ({
  xmlid: record.id,
  sequence: nextSequence(),
  name: translatedText(record, 'name'),
  expressionLabel: textOf(record, 'expression_label'),
  figureType: textOf(record, 'figure_type') || 'monetary',
}));

const lineNodes = directRecords(reportRecord.fields.get('line_ids')).map((record) =>
  parseLine(record, null, null),
);
const flatLines: ReportLine[] = [];
const flatten = (nodes: LineNode[]): void => {
  for (const node of nodes) {
    flatLines.push(node.line);
    flatten(node.children);
  }
};
flatten(lineNodes);

const expressions = flatLines.reduce((sum, line) => sum + line.expressions.length, 0);
const counts = { reports: 1, columns: columns.length, lines: flatLines.length, expressions };
const expected = { reports: 1, columns: 2, lines: 39, expressions: 78 };
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const report = {
  provenance: {
    module: 'l10n_lv',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
    autoSequence,
  },
  counts,
  xmlid: reportRecord.id,
  name: translatedText(reportRecord, 'name'),
  countryRef: refOf(reportRecord, 'country_id'),
  rootReportRef: refOf(reportRecord, 'root_report_id'),
  allowForeignVat: reportRecord.fields.get('allow_foreign_vat')?.attrs['eval'] === 'True',
  availabilityCondition: textOf(reportRecord, 'availability_condition') || null,
  sequence: reportSequence,
  columns,
  lines: flatLines,
};

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
