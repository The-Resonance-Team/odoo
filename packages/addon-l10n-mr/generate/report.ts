/**
 * One-off generator for the Mauritania tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_mr tax report XML and emits
 * lib/report-bundle.json:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-mr/generate/report.ts
 *
 * ODOO_OLD_ROOT defaults to ../odoo-old next to the repository root.
 * Provenance: addons/l10n_mr/data/account_tax_report_data.xml.
 *
 * The file's <odoo auto_sequence="1"> makes Odoo's XML loader assign a
 * sequence to every record of a model with a sequence field, from one counter
 * per file (odoo/tools/convert.py:473, :628, :661-665). account.report,
 * account.report.column and account.report.line have one; account.report.expression
 * does not (account_report.py:54, :441, :1048). Records are processed depth-first
 * in document order, so the report is 10, columns 20-50 and lines 60-280.
 *
 * hierarchyLevel reproduces _compute_hierarchy_level
 * (account_report.py:468-475): an explicit XML value wins, otherwise a child of
 * a level-0 line is +3 and any other child is +2. foldability reproduces
 * _compute_foldability (:487-502) with no groupby in this file: lines with
 * children are always_unfolded, else aggregation/external expressions make it
 * never_unfolded, else always_unfolded.
 *
 * references records what each verbatim formula reads, following the model
 * code: tax_tags formulas name one tax tag (optional leading '-' and
 * whitespace normalized), aggregation formulas are sums of
 * line_code.expression_label terms, and this report has no account_codes
 * formula. Re-run `bun fmt lib/report-bundle.json` after regenerating.
 */
import { resolve } from 'node:path';

import { elements, parseXml, textOf, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOldRoot, 'addons/l10n_mr/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

function fieldMap(record: XmlElement): Map<string, XmlElement> {
  const fields = new Map<string, XmlElement>();
  for (const child of elements(record)) {
    if (child.name !== 'field') continue;
    const name = child.attrs['name'];
    if (name) fields.set(name, child);
  }
  return fields;
}

function fieldRecords(field: XmlElement | undefined): XmlElement[] {
  if (!field) return [];
  return elements(field).filter((child) => child.name === 'record');
}

function textField(fields: Map<string, XmlElement>, name: string): string | null {
  const field = fields.get(name);
  if (!field) return null;
  const text = textOf(field);
  return text === '' ? null : text;
}

function refField(fields: Map<string, XmlElement>, name: string): string | null {
  return fields.get(name)?.attrs['ref'] ?? null;
}

function evalField(fields: Map<string, XmlElement>, name: string): string | null {
  return fields.get(name)?.attrs['eval'] ?? null;
}

function translated(
  fields: Map<string, XmlElement>,
  name: string,
): { en_US?: string; fr_FR?: string } {
  const out: { en_US?: string; fr_FR?: string } = {};
  const base = textField(fields, name);
  const fr = textField(fields, `${name}@fr`);
  if (base) out.en_US = base;
  if (fr) out.fr_FR = fr;
  return out;
}

interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

function referencesFor(engine: string, formula: string): References {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  if (engine === 'tax_tags') {
    tags.push(formula.trim().replace(/\s+/g, ' ').replace(/^-\s*/, ''));
  } else if (engine === 'aggregation') {
    for (const term of formula.replace(/\s+/g, '').split(/[+-]/)) {
      if (!term) continue;
      const match = /^([A-Za-z0-9_]+)\.[A-Za-z0-9_]+$/.exec(term);
      if (!match) throw new Error(`unsupported aggregation term: ${term} in ${formula}`);
      const code = match[1] as string;
      if (!lineCodes.includes(code)) lineCodes.push(code);
    }
  } else if (engine === 'account_codes') {
    throw new Error('account_codes references are not implemented for this generator');
  }
  return { tags, lineCodes, accountCodes: [] };
}

const document = parseXml(await Bun.file(sourceFile).text());
const odoo = elements(document).find((element) => element.name === 'odoo');
if (!odoo) throw new Error('missing <odoo> root');
if (odoo.attrs['auto_sequence'] !== '1') throw new Error('expected auto_sequence="1"');

const topRecords = elements(odoo).filter((element) => element.name === 'record');
const reportRecord = topRecords.find((record) => record.attrs['model'] === 'account.report');
if (!reportRecord) throw new Error('missing account.report record');
const reportFields = fieldMap(reportRecord);

let sequenceCounter = 0;
const nextSequence = (): number => {
  sequenceCounter += 10;
  return sequenceCounter;
};

const reportSequence = nextSequence();
const columns = fieldRecords(reportFields.get('column_ids')).map((record) => {
  const fields = fieldMap(record);
  return {
    xmlid: record.attrs['id'] as string,
    sequence: nextSequence(),
    name: translated(fields, 'name'),
    expressionLabel: textField(fields, 'expression_label'),
  };
});

interface RawLine {
  readonly record: XmlElement;
  readonly parentXmlid: string | null;
}

const rawLines: RawLine[] = [];
function walkLines(records: XmlElement[], parentXmlid: string | null): void {
  for (const record of records) {
    rawLines.push({ record, parentXmlid });
    walkLines(fieldRecords(fieldMap(record).get('children_ids')), record.attrs['id'] as string);
  }
}
walkLines(fieldRecords(reportFields.get('line_ids')), null);

const levelByXmlid = new Map<string, number>();
const lines = rawLines.map(({ record, parentXmlid }) => {
  const fields = fieldMap(record);
  const xmlid = record.attrs['id'] as string;
  const explicitLevel = textField(fields, 'hierarchy_level');
  const parentLevel = parentXmlid === null ? null : (levelByXmlid.get(parentXmlid) ?? null);
  const hierarchyLevel =
    explicitLevel !== null
      ? Number(explicitLevel)
      : parentLevel === null
        ? 1
        : parentLevel + (parentLevel === 0 ? 3 : 2);
  levelByXmlid.set(xmlid, hierarchyLevel);

  const expressions = fieldRecords(fields.get('expression_ids')).map((expressionRecord) => {
    const expressionFields = fieldMap(expressionRecord);
    const label = textField(expressionFields, 'label');
    const engine = textField(expressionFields, 'engine');
    const formula = textField(expressionFields, 'formula');
    if (!label || !engine || !formula) {
      throw new Error(`incomplete expression ${expressionRecord.attrs['id']}`);
    }
    return {
      xmlid: expressionRecord.attrs['id'] as string,
      label,
      engine,
      formula,
      subformula: textField(expressionFields, 'subformula'),
      dateScope: textField(expressionFields, 'date_scope') ?? 'strict_range',
      carryoverTarget: textField(expressionFields, 'carryover_target'),
      references: referencesFor(engine, formula),
    };
  });

  const hasGroupby = fields.has('groupby');
  if (hasGroupby) throw new Error('groupby is not modelled by this generator');
  const aggregates = expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  const foldability =
    fieldRecords(fields.get('children_ids')).length > 0
      ? 'always_unfolded'
      : aggregates
        ? 'never_unfolded'
        : 'always_unfolded';

  return {
    xmlid,
    code: textField(fields, 'code'),
    name: translated(fields, 'name'),
    hierarchyLevel,
    parentXmlid,
    sequence: nextSequence(),
    foldability,
    expressions,
  };
});

const report = {
  xmlid: reportRecord.attrs['id'] as string,
  name: translated(reportFields, 'name'),
  rootReportRef: refField(reportFields, 'root_report_id'),
  countryRef: refField(reportFields, 'country_id'),
  allowForeignVat: evalField(reportFields, 'allow_foreign_vat') === 'True',
  availabilityCondition: textField(reportFields, 'availability_condition'),
  sequence: reportSequence,
  columns,
  lines,
};

// --- Self-verification ---
const expressions = lines.flatMap((line) => line.expressions);
const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  taxTagsExpressions: expressions.filter((expression) => expression.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((expression) => expression.engine === 'aggregation')
    .length,
  externalExpressions: expressions.filter((expression) => expression.engine === 'external').length,
  linesWithoutCode: lines.filter((line) => line.code === null).length,
  alwaysUnfolded: lines.filter((line) => line.foldability === 'always_unfolded').length,
  neverUnfolded: lines.filter((line) => line.foldability === 'never_unfolded').length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 4,
  lines: 23,
  expressions: 28,
  taxTagsExpressions: 9,
  aggregationExpressions: 12,
  externalExpressions: 7,
  linesWithoutCode: 2,
  alwaysUnfolded: 9,
  neverUnfolded: 14,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const lineXmlids = new Set(lines.map((line) => line.xmlid));
const lineCodes = new Set(lines.flatMap((line) => (line.code === null ? [] : [line.code])));
if (lineCodes.size !== lines.length - counts.linesWithoutCode)
  throw new Error('duplicate line code');
for (const line of lines) {
  if (line.parentXmlid !== null && !lineXmlids.has(line.parentXmlid)) {
    throw new Error(`dangling parent: ${line.xmlid} -> ${line.parentXmlid}`);
  }
  const labels = new Set(line.expressions.map((expression) => expression.label));
  if (labels.size !== line.expressions.length) throw new Error(`duplicate label in ${line.xmlid}`);
  for (const expression of line.expressions) {
    for (const code of expression.references.lineCodes) {
      if (!lineCodes.has(code)) {
        throw new Error(`dangling aggregation reference: ${expression.xmlid} -> ${code}`);
      }
    }
  }
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
