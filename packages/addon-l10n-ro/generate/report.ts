/**
 * One-off generator for the Romania VAT report (D300) structure.
 *
 * Reads the pinned odoo-old l10n_ro data file and emits lib/report-bundle.json:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ro/generate/report.ts
 *
 * Source: addons/l10n_ro/data/account_tax_report_data.xml
 *
 * The XML root is <odoo auto_sequence="1">, so every record of a model with a
 * sequence field gets Odoo's auto sequence (odoo/tools/convert.py:628,
 * :662-666: one counter per file, first value 10, step 10). In this file those
 * models are account.report, account.report.column and account.report.line;
 * account.report.expression has no sequence field.
 *
 * Document order follows _tag_record (odoo/tools/convert.py): a record is
 * created first and its nested records afterwards, in field order. Records
 * nested under one2many fields are walked accordingly.
 *
 * The aggregation_formula shortcut creates a 'balance' aggregation expression
 * (account_report.py:_inverse_aggregation_formula, _create_report_expression):
 * it has no XML id, so it is stored under the synthetic id
 * `<line xmlid>_balance`, like the VN peer bundle.
 * The emitted JSON is formatted with the repo formatter before committing.
 */
import { resolve } from 'node:path';

import { field, fieldText, fieldValue, parseXml, records, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const xmlPath = resolve(odooOld, 'addons/l10n_ro/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

const doc = parseXml(await Bun.file(xmlPath).text());
const root = doc.children.find((child) => child.tag === 'odoo');
if (!root) throw new Error('missing <odoo> root');

function* walkRecords(element: XmlElement): Generator<XmlElement> {
  for (const record of records(element)) {
    yield record;
    for (const f of record.children.filter((child) => child.tag === 'field')) {
      yield* walkRecords(f);
    }
  }
}

const sequenceById = new Map<string, number>();
let sequence = 0;
for (const record of walkRecords(root)) {
  if (!SEQUENCED_MODELS.has(record.attrs['model'] ?? '')) continue;
  sequence += 10;
  sequenceById.set(record.attrs['id'] as string, sequence);
}

/** A field's verbatim text, or the xmlid of its ref attribute. */
function reference(record: XmlElement, name: string): string | null {
  const found = field(record, name);
  if (!found) return null;
  const ref = found.attrs['ref'];
  if (ref !== undefined) return ref;
  const text = found.text.trim();
  return text === '' ? null : text;
}

function translated(record: XmlElement): { en_US?: string; ro_RO?: string } {
  const en = fieldText(record, 'name') ?? '';
  const ro = fieldText(record, 'name@ro') ?? '';
  const out: { en_US?: string; ro_RO?: string } = {};
  if (en) out.en_US = en;
  if (ro) out.ro_RO = ro;
  return out;
}

function normalizedTag(formula: string): string {
  return formula.trim().replace(/\s+/g, ' ').replace(/^-/, '');
}

function aggregationCodes(formula: string): string[] {
  const codes: string[] = [];
  for (const match of formula.matchAll(/([A-Za-z0-9_]+)\.[A-Za-z0-9_]+/g)) {
    const code = match[1] as string;
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

interface Line {
  xmlid: string;
  code: string;
  name: { en_US?: string; ro_RO?: string };
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  expressions: Expression[];
  childXmlids: string[];
}

interface Expression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: { tags: string[]; lineCodes: string[]; accountCodes: string[] };
}

const reportRecord = [...walkRecords(root)].find(
  (record) => record.attrs['model'] === 'account.report',
);
if (!reportRecord) throw new Error('missing account.report record');

const columnIdsField = field(reportRecord, 'column_ids');
const columns = (columnIdsField ? records(columnIdsField) : []).map((record) => ({
  xmlid: record.attrs['id'] as string,
  sequence: sequenceById.get(record.attrs['id'] as string) as number,
  name: translated(record),
  expressionLabel: fieldText(record, 'expression_label') ?? '',
}));

function expressionOf(record: XmlElement): Expression {
  const xmlid = record.attrs['id'] as string;
  const engine = fieldText(record, 'engine') ?? '';
  const formula = fieldText(record, 'formula') ?? '';
  return {
    xmlid,
    label: fieldText(record, 'label') ?? '',
    engine,
    formula,
    subformula: fieldText(record, 'subformula'),
    dateScope: fieldText(record, 'date_scope') ?? 'strict_range',
    carryoverTarget: fieldText(record, 'carryover_target'),
    references: {
      tags: engine === 'tax_tags' ? [normalizedTag(formula)] : [],
      lineCodes: engine === 'aggregation' ? aggregationCodes(formula) : [],
      accountCodes: [],
    },
  };
}

function collectLine(record: XmlElement, parent: Line | null): Line {
  const xmlid = record.attrs['id'] as string;
  const level = parent === null ? 1 : parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2);
  const expressionsField = field(record, 'expression_ids');
  const expressions = (expressionsField ? records(expressionsField) : []).map(expressionOf);
  const aggregation = fieldText(record, 'aggregation_formula');
  if (aggregation !== null) {
    if (expressions.some((expression) => expression.label === 'balance')) {
      throw new Error(`${xmlid}: aggregation shortcut replaces an explicit balance expression`);
    }
    expressions.push({
      xmlid: `${xmlid}_balance`,
      label: 'balance',
      engine: 'aggregation',
      formula: aggregation.replace(/^[ \t\n]+/, ''),
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: { tags: [], lineCodes: aggregationCodes(aggregation), accountCodes: [] },
    });
  }
  const childrenField = field(record, 'children_ids');
  const line: Line = {
    xmlid,
    code: fieldText(record, 'code') ?? '',
    name: translated(record),
    hierarchyLevel: level,
    parentXmlid: parent ? parent.xmlid : null,
    sequence: sequenceById.get(xmlid) as number,
    foldability: 'always_unfolded',
    expressions,
    childXmlids: [],
  };
  lines.push(line);
  if (childrenField) {
    for (const childRecord of records(childrenField)) {
      const child = collectLine(childRecord, line);
      line.childXmlids.push(child.xmlid);
    }
  }
  line.foldability = line.childXmlids.length
    ? 'always_unfolded'
    : expressions.some(
          (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
        )
      ? 'never_unfolded'
      : 'always_unfolded';
  return line;
}

const lines: Line[] = [];
const lineIdsField = field(reportRecord, 'line_ids');
if (lineIdsField) {
  for (const record of records(lineIdsField)) collectLine(record, null);
}

const allExpressions = lines.flatMap((line) => line.expressions);
const counts = {
  columns: columns.length,
  lines: lines.length,
  expressions: allExpressions.length,
  taxTagsExpressions: allExpressions.filter((expression) => expression.engine === 'tax_tags')
    .length,
  aggregationExpressions: allExpressions.filter((expression) => expression.engine === 'aggregation')
    .length,
  distinctTagReferences: new Set(allExpressions.flatMap((expression) => expression.references.tags))
    .size,
};

const expected: Record<keyof typeof counts, number> = {
  columns: 1,
  lines: 84,
  expressions: 84,
  taxTagsExpressions: 66,
  aggregationExpressions: 18,
  distinctTagReferences: 66,
};

const lineCodes = new Set(lines.map((line) => line.code));
for (const line of lines) {
  for (const expression of line.expressions) {
    for (const code of expression.references.lineCodes) {
      if (!lineCodes.has(code))
        throw new Error(`dangling aggregation reference: ${expression.xmlid} -> ${code}`);
    }
  }
}

if (process.argv.includes('--print-counts')) {
  process.stdout.write(`${JSON.stringify(counts, null, 2)}\n`);
} else {
  for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
    if (expected[key] !== -1 && counts[key] !== expected[key]) {
      throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
    }
  }
  const report = {
    xmlid: reportRecord.attrs['id'] as string,
    name: translated(reportRecord),
    countryRef: reference(reportRecord, 'country_id'),
    rootReportRef: reference(reportRecord, 'root_report_id'),
    allowForeignVat: fieldValue(reportRecord, 'allow_foreign_vat') === true,
    availabilityCondition: fieldText(reportRecord, 'availability_condition'),
    sequence: sequenceById.get(reportRecord.attrs['id'] as string) as number,
    columns,
    lines,
  };
  await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
}
