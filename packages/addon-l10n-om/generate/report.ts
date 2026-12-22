/**
 * One-off generator for the Oman VAT Return report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_om/data/tax_report.xml and emits lib/report.json. Run after
 * generate/bundle.ts (it cross-checks the report's tax tags against the tax
 * bundle):
 *
 *   ODOO_ROOT=/path/to/odoo-old bun run packages/addon-l10n-om/generate/report.ts
 *
 * Sequence numbers reproduce the XML loader's auto_sequence counter
 * (odoo/tools/convert.py:473, :628, :661-666): the <odoo auto_sequence="1">
 * root makes every record whose model has a sequence field consume the next
 * multiple of 10, and nested records are created after their parent
 * (odoo/tools/convert.py:483-488), so the order is document pre-order. The
 * report is 10, the two columns 20 and 30, and the 27 lines 40 to 300.
 */
import { resolve } from 'node:path';

import { parseOdooXml, type XmlNode } from './parse';
import { translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_ROOT ?? resolve(repoRoot, '../odoo-old');
const xmlFile = resolve(odooRoot, 'addons/l10n_om/data/tax_report.xml');
const bundleFile = resolve(generatorDir, '../lib/bundle.json');
const outFile = resolve(generatorDir, '../lib/report.json');

interface RawField {
  readonly name: string;
  readonly text: string;
  readonly ref: string | null;
  readonly eval: string | null;
  readonly records: readonly RawRecord[];
}

interface RawRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly fields: readonly RawField[];
}

function toRecord(node: XmlNode): RawRecord {
  const fields: RawField[] = [];
  for (const child of node.children) {
    if (child.tag !== 'field') continue;
    fields.push({
      name: child.attrs['name'] ?? '',
      text: child.text.trim(),
      ref: child.attrs['ref'] ?? null,
      eval: child.attrs['eval'] ?? null,
      records: child.children.filter((c) => c.tag === 'record').map(toRecord),
    });
  }
  return { xmlid: node.attrs['id'] ?? '', model: node.attrs['model'] ?? '', fields };
}

const fieldOf = (record: RawRecord, name: string): RawField | undefined =>
  record.fields.find((field) => field.name === name);

const textField = (record: RawRecord, name: string): string => fieldOf(record, name)?.text ?? '';

const nameOf = (record: RawRecord): { en_US?: string; ar?: string } =>
  translated(textField(record, 'name'), textField(record, 'name@ar'));

interface OutExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
}

interface OutLine {
  readonly xmlid: string;
  readonly name: { en_US?: string; ar?: string };
  readonly code: string | null;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly expressions: readonly OutExpression[];
}

interface OutColumn {
  readonly xmlid: string;
  readonly name: { en_US?: string; ar?: string };
  readonly expressionLabel: string;
  readonly figureType: string;
  readonly sequence: number;
}

const document = parseOdooXml(await Bun.file(xmlFile).text());
const topRecords = document.children.filter((node) => node.tag === 'record').map(toRecord);

const columns: OutColumn[] = [];
const lines: OutLine[] = [];
let report: Record<string, unknown> | null = null;
let sequence = 0;
const nextSequence = (): number => (sequence += 10);

function walkRecord(record: RawRecord, parentLine: OutLine | null): void {
  if (record.model === 'account.report') {
    report = {
      xmlid: record.xmlid,
      name: nameOf(record),
      rootReportRef: fieldOf(record, 'root_report_id')?.ref ?? null,
      countryRef: fieldOf(record, 'country_id')?.ref ?? null,
      allowForeignVat: fieldOf(record, 'allow_foreign_vat')?.eval === '1',
      availabilityCondition: textField(record, 'availability_condition'),
      sequence: nextSequence(),
    };
    for (const field of record.fields) {
      for (const child of field.records) walkRecord(child, null);
    }
  } else if (record.model === 'account.report.column') {
    columns.push({
      xmlid: record.xmlid,
      name: nameOf(record),
      expressionLabel: textField(record, 'expression_label'),
      // The XML sets no figure_type; Odoo's column default is monetary
      // (account_report.py:1051).
      figureType: 'monetary',
      sequence: nextSequence(),
    });
  } else if (record.model === 'account.report.line') {
    const expressions: OutExpression[] = [];
    // hierarchy_level is computed and stored (account_report.py:424-432,
    // :467-475): an explicit XML value wins (the seven sections set 0);
    // otherwise a child is parent.level + 3 when the parent is 0, else + 2,
    // and a root without a value is 1.
    const explicitLevel = textField(record, 'hierarchy_level');
    const hierarchyLevel =
      explicitLevel !== ''
        ? Number(explicitLevel)
        : parentLine === null
          ? 1
          : parentLine.hierarchyLevel + (parentLine.hierarchyLevel === 0 ? 3 : 2);
    const line: OutLine = {
      xmlid: record.xmlid,
      name: nameOf(record),
      code: textField(record, 'code') || null,
      hierarchyLevel,
      parentXmlid: parentLine?.xmlid ?? null,
      sequence: nextSequence(),
      expressions,
    };
    lines.push(line);
    for (const field of record.fields) {
      if (field.name === 'children_ids') {
        for (const child of field.records) walkRecord(child, line);
      } else if (field.name === 'expression_ids') {
        for (const child of field.records) {
          expressions.push({
            xmlid: child.xmlid,
            label: textField(child, 'label'),
            engine: textField(child, 'engine'),
            formula: textField(child, 'formula'),
            subformula: textField(child, 'subformula') || null,
          });
        }
      }
    }
  } else {
    throw new Error(`unexpected model in tax_report.xml: ${record.model}`);
  }
}

for (const record of topRecords) walkRecord(record, null);

const expressions = lines.flatMap((line) => line.expressions);
const counts = {
  reports: report === null ? 0 : 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 2,
  lines: 27,
  expressions: 28,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const lineCodes = new Set(lines.flatMap((line) => (line.code === null ? [] : [line.code])));
const aggregationTerms = (formula: string): string[] =>
  formula
    .replace(/[\s()]/g, '')
    .split(/[-+/*]/)
    .filter((term) => term !== '' && !/^([0-9]*[.])?[0-9]*$/.test(term));
for (const expression of expressions) {
  if (expression.engine === 'aggregation') {
    for (const term of aggregationTerms(expression.formula)) {
      const [lineCode] = term.split('.');
      if (!lineCodes.has(lineCode)) {
        throw new Error(`aggregation reads unknown line code: ${expression.xmlid} -> ${lineCode}`);
      }
    }
  }
}

const rawBundle = (await Bun.file(bundleFile).json()) as {
  taxes: { repartitionLines: { tagNames: string[] }[] }[];
};
const bundleTags = new Set(
  rawBundle.taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
);
for (const expression of expressions) {
  if (expression.engine !== 'tax_tags') continue;
  const tag = expression.formula.replace(/^-+/, '');
  if (!bundleTags.has(tag)) throw new Error(`report tag not produced by a tax: ${tag}`);
}

if (report === null) throw new Error('tax_report.xml has no account.report record');
const header: Record<string, unknown> = report;
const fullReport = { ...header, columns, lines };
await Bun.write(outFile, `${JSON.stringify(fullReport, null, 2)}\n`);
process.stdout.write(
  `wrote ${outFile} (${columns.length} columns, ${lines.length} lines, ${expressions.length} expressions)\n`,
);
