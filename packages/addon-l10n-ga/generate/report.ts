/**
 * One-off generator for the Gabon tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_ga tax report XML and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-ga/generate/report.ts [odoo-root]
 *
 * odoo-root defaults to ../odoo-old next to this checkout.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ga/data/account_tax_report_data.xml
 *     (1 account.report, 2 account.report.column, 78 account.report.line,
 *      75 account.report.expression)
 *
 * The XML root has no auto_sequence attribute, so the Odoo loader assigns no
 * automatic sequence (odoo/tools/convert.py:628, :661-666): the report and its
 * columns keep the Integer default 0, and every line carries its explicit
 * sequence. hierarchyLevel reproduces _compute_hierarchy_level
 * (addons/account/models/account_report.py:470-478) with explicit XML values
 * taking precedence; foldability reproduces _compute_foldability
 * (account_report.py:490-502) for this data (no groupby is set).
 */
import { resolve } from 'node:path';

import type { GaTranslatedText } from '../lib/types';
import { translated } from './values';
import { childrenNamed, parseXml, textOf, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.argv[2] ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooRoot, 'addons/l10n_ga/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

function fieldOf(record: XmlElement, name: string): XmlElement | undefined {
  return record.children.find((child) => child.tag === 'field' && child.attrs['name'] === name);
}

function textField(record: XmlElement, name: string): string | null {
  const field = fieldOf(record, name);
  if (!field) return null;
  const text = textOf(field);
  return text === '' ? null : text;
}

function refField(record: XmlElement, name: string): string | null {
  return fieldOf(record, name)?.attrs['ref'] ?? null;
}

function evalField(record: XmlElement, name: string): string | null {
  return fieldOf(record, name)?.attrs['eval'] ?? null;
}

function nestedRecords(record: XmlElement, name: string): readonly XmlElement[] {
  const field = fieldOf(record, name);
  if (!field) return [];
  return childrenNamed(field, 'record');
}

interface References {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

/** Mirrors _get_tax_tags_domain (account_account_tag.py:87-95) and
 * _get_aggregation_terms_details (account_report.py:969-992). */
function referencesOf(engine: string, formula: string): References {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  if (engine === 'tax_tags') {
    const tag = formula.replace(/^-+/, '');
    if (tag) tags.push(tag);
  }
  if (engine === 'aggregation') {
    const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
    for (const term of terms) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const [lineCode] = term.split('.');
      if (lineCode && !lineCodes.includes(lineCode)) lineCodes.push(lineCode);
    }
  }
  return { tags, lineCodes, accountCodes: [] };
}

interface BuiltExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: References;
}

function buildExpression(record: XmlElement): BuiltExpression {
  const engine = textField(record, 'engine') ?? '';
  const formula = textField(record, 'formula') ?? '';
  const carryoverText = textField(record, 'carryover_target');
  const carryoverEval = evalField(record, 'carryover_target');
  return {
    xmlid: record.attrs['id'] as string,
    label: textField(record, 'label') ?? '',
    engine,
    formula,
    subformula: textField(record, 'subformula'),
    dateScope: textField(record, 'date_scope') ?? 'strict_range',
    carryoverTarget: carryoverEval === 'False' ? null : carryoverText,
    references: referencesOf(engine, formula),
  };
}

interface BuiltLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: GaTranslatedText;
  readonly sequence: number;
  readonly explicitLevel: number | null;
  readonly parentXmlid: string | null;
  readonly children: readonly BuiltLine[];
  readonly expressions: readonly BuiltExpression[];
}

function buildLine(record: XmlElement, parentXmlid: string | null): BuiltLine {
  const xmlid = record.attrs['id'] as string;
  const explicitLevel = textField(record, 'hierarchy_level');
  return {
    xmlid,
    code: textField(record, 'code') ?? '',
    name: translated(textField(record, 'name') ?? '', textField(record, 'name@fr') ?? ''),
    sequence: Number(textField(record, 'sequence') ?? '0'),
    explicitLevel: explicitLevel === null ? null : Number(explicitLevel),
    parentXmlid,
    children: nestedRecords(record, 'children_ids').map((child) => buildLine(child, xmlid)),
    expressions: nestedRecords(record, 'expression_ids').map(buildExpression),
  };
}

interface FinalLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: GaTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly expressions: readonly BuiltExpression[];
}

const root = parseXml(await Bun.file(sourceFile).text());
const reportRecord = childrenNamed(root, 'record').find(
  (record) => record.attrs['model'] === 'account.report',
);
if (!reportRecord) throw new Error('no account.report record in the data file');

const topLines = nestedRecords(reportRecord, 'line_ids').map((record) => buildLine(record, null));

const lines: FinalLine[] = [];
function visit(line: BuiltLine, parentLevel: number | null): void {
  const level =
    line.explicitLevel !== null
      ? line.explicitLevel
      : parentLevel === null
        ? 1
        : parentLevel === 0
          ? 3
          : parentLevel + 2;
  const hasAggregation = line.expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  const foldability =
    line.children.length > 0
      ? 'always_unfolded'
      : hasAggregation
        ? 'never_unfolded'
        : 'always_unfolded';
  lines.push({
    xmlid: line.xmlid,
    code: line.code,
    name: line.name,
    hierarchyLevel: level,
    parentXmlid: line.parentXmlid,
    sequence: line.sequence,
    foldability,
    expressions: line.expressions,
  });
  for (const child of line.children) visit(child, level);
}
for (const line of topLines) visit(line, null);

const columns = nestedRecords(reportRecord, 'column_ids').map((record) => ({
  xmlid: record.attrs['id'] as string,
  sequence: Number(textField(record, 'sequence') ?? '0'),
  name: translated(textField(record, 'name') ?? '', textField(record, 'name@fr') ?? ''),
  expressionLabel: textField(record, 'expression_label') ?? '',
  figureType: textField(record, 'figure_type') ?? 'monetary',
}));

const report = {
  xmlid: reportRecord.attrs['id'] as string,
  name: translated(textField(reportRecord, 'name') ?? '', textField(reportRecord, 'name@fr') ?? ''),
  countryRef: refField(reportRecord, 'country_id') ?? '',
  rootReportRef: refField(reportRecord, 'root_report_id') ?? '',
  sequence: Number(textField(reportRecord, 'sequence') ?? '0'),
  allowForeignVat: evalField(reportRecord, 'allow_foreign_vat') === 'True',
  availabilityCondition: textField(reportRecord, 'availability_condition') ?? '',
  columns,
  lines,
};

const expressionCount = lines.reduce((sum, line) => sum + line.expressions.length, 0);
const expected = {
  columns: 2,
  lines: 78,
  expressions: 75,
};
if (columns.length !== expected.columns) throw new Error(`columns: ${columns.length}`);
if (lines.length !== expected.lines) throw new Error(`lines: ${lines.length}`);
if (expressionCount !== expected.expressions) throw new Error(`expressions: ${expressionCount}`);
const codes = new Set(lines.map((line) => line.code));
if (codes.size !== lines.length) throw new Error('duplicate report line code');

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
// Keep the committed JSON byte-stable under the repo formatter.
Bun.spawnSync({ cmd: ['bun', 'fmt', outFile] });
process.stdout.write(
  `wrote ${outFile}\n${JSON.stringify(
    {
      columns: columns.length,
      lines: lines.length,
      expressions: expressionCount,
      tags: new Set(
        lines.flatMap((line) =>
          line.expressions.flatMap((expression) => expression.references.tags),
        ),
      ).size,
      lineCodes: new Set(
        lines.flatMap((line) =>
          line.expressions.flatMap((expression) => expression.references.lineCodes),
        ),
      ).size,
    },
    null,
    2,
  )}\n`,
);
