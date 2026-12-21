/**
 * One-off generator for the Mozambique tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_mz tax report and
 * emits lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-mz/generate/report.ts
 *
 * Provenance: addons/l10n_mz/data/tax_report.xml (308 lines; 1 account.report,
 * 1 account.report.column, 33 account.report.line and 19 explicit
 * account.report.expression records, plus 4 aggregation expressions created by
 * the aggregation_formula inverse of account.report.line).
 *
 * The XML sets no sequence: `sequence` reproduces Odoo's XML loader
 * auto_sequence counter (odoo/tools/convert.py:473, :662-666): +10 per record
 * of a model having a sequence field, in depth-first document order. Only the
 * report, the column and the lines have one (expressions have no sequence
 * field), so the report is 10, the column 20 and the 33 lines 30-350.
 *
 * `hierarchyLevel` reproduces _compute_hierarchy_level
 * (account_report.py:468-475): an explicit XML value wins (the three frames
 * set 0), otherwise parent level + 3 after a frame and + 2 deeper, 1 at root.
 * `foldability` reproduces _compute_foldability (account_report.py:489-502)
 * for this report: no groupby is set anywhere, children => always_unfolded,
 * else aggregation/external => never_unfolded, else always_unfolded.
 *
 * `references` records what each verbatim formula reads, following the model
 * code: tax_tags formulas name a tax tag, optional leading '-' normalized
 * (account_account_tag.py:87-95); aggregation formulas are sums of
 * line_code.expression_label terms (_get_aggregation_terms_details,
 * account_report.py:972-995). No account_codes expression exists in this
 * report.
 */
import { resolve } from 'node:path';

import {
  evalOf,
  fieldOf,
  nestedOf,
  parseXml,
  recordsOf,
  refOf,
  textOf,
  type XmlRecord,
} from './xml';
import { formatJson } from './json';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooRoot, 'addons/l10n_mz/data/tax_report.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const document = parseXml(await Bun.file(sourceFile).text());
const top = recordsOf(document);
const reportRecord = top.find((record) => record.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record in tax_report.xml');

const translated = (text: string): { en_US?: string } => (text ? { en_US: text } : {});

let sequence = 0;
const nextSequence = (): number => {
  sequence += 10;
  return sequence;
};

interface BuiltExpression {
  xmlid: string | null;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: { tags: string[]; lineCodes: string[]; accountCodes: string[] };
}

interface BuiltLine {
  xmlid: string;
  code: string | null;
  name: { en_US?: string };
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: string;
  expressions: BuiltExpression[];
}

const taxTagName = (formula: string): string =>
  formula.trim().replace(/\s+/g, ' ').replace(/^-+/, '');

const aggregationLineCodes = (formula: string): string[] => {
  const codes: string[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const [lineCode] = term.split('.');
    if (lineCode && !codes.includes(lineCode)) codes.push(lineCode);
  }
  return codes;
};

const referencesOf = (engine: string, formula: string) => ({
  tags: engine === 'tax_tags' ? [taxTagName(formula)] : [],
  lineCodes: engine === 'aggregation' ? aggregationLineCodes(formula) : [],
  accountCodes: [],
});

const expressionOf = (record: XmlRecord): BuiltExpression => {
  const label = textOf(record, 'label');
  const engine = textOf(record, 'engine');
  const formula = textOf(record, 'formula');
  return {
    xmlid: record.id || null,
    label,
    engine,
    formula,
    subformula: textOf(record, 'subformula') || null,
    dateScope: textOf(record, 'date_scope') || 'strict_range',
    carryoverTarget: textOf(record, 'carryover_target') || null,
    references: referencesOf(engine, formula),
  };
};

const lines: BuiltLine[] = [];

function walkLine(record: XmlRecord, parent: BuiltLine | null): void {
  const explicitLevel = textOf(record, 'hierarchy_level');
  const hierarchyLevel =
    explicitLevel !== ''
      ? Number(explicitLevel)
      : parent === null
        ? 1
        : parent.hierarchyLevel === 0
          ? parent.hierarchyLevel + 3
          : parent.hierarchyLevel + 2;

  const expressions = nestedOf(record, 'expression_ids').map(expressionOf);
  const aggregation = textOf(record, 'aggregation_formula');
  if (aggregation) {
    const formula = aggregation.replace(/^[ \t\n]+/, '');
    expressions.push({
      xmlid: null,
      label: 'balance',
      engine: 'aggregation',
      formula,
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: referencesOf('aggregation', formula),
    });
  }

  const line: BuiltLine = {
    xmlid: record.id,
    code: textOf(record, 'code') || null,
    name: translated(textOf(record, 'name')),
    hierarchyLevel,
    parentXmlid: parent?.xmlid ?? null,
    sequence: nextSequence(),
    foldability: 'always_unfolded',
    expressions,
  };
  if (nestedOf(record, 'children_ids').length > 0) {
    line.foldability = 'always_unfolded';
  } else if (expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')) {
    line.foldability = 'never_unfolded';
  }
  if (fieldOf(record, 'groupby')) throw new Error('groupby is set; foldability rule incomplete');
  lines.push(line);
  for (const child of nestedOf(record, 'children_ids')) walkLine(child, line);
}

const reportSequence = nextSequence();
const columns = nestedOf(reportRecord, 'column_ids').map((record) => ({
  xmlid: record.id,
  sequence: nextSequence(),
  name: translated(textOf(record, 'name')),
  expressionLabel: textOf(record, 'expression_label'),
  figureType: textOf(record, 'figure_type') || null,
}));
for (const record of nestedOf(reportRecord, 'line_ids')) walkLine(record, null);

const parentCount = lines.filter((l) => l.parentXmlid === null).length;
const roots = lines.filter((l) => l.parentXmlid === null).map((l) => l.xmlid);
const expressions = lines.flatMap((l) => l.expressions);
const explicitExpressions = expressions.filter((e) => e.xmlid !== null).length;
const tagNames = [...new Set(expressions.flatMap((e) => e.references.tags))];
const lineCodes = [...new Set(expressions.flatMap((e) => e.references.lineCodes))];
const knownCodes = new Set(
  lines.map((l) => l.code).filter((code): code is string => code !== null),
);
for (const code of lineCodes) {
  if (!knownCodes.has(code)) throw new Error(`dangling aggregation line code: ${code}`);
}

const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  rootLines: parentCount,
  expressions: expressions.length,
  explicitExpressions,
  taxTagExpressions: expressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((e) => e.engine === 'aggregation').length,
  externalExpressions: expressions.filter((e) => e.engine === 'external').length,
  tagNames: tagNames.length,
  aggregationLineCodes: lineCodes.length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 1,
  lines: 33,
  rootLines: 3,
  expressions: 23,
  explicitExpressions: 19,
  taxTagExpressions: 10,
  aggregationExpressions: 8,
  externalExpressions: 5,
  tagNames: 10,
  aggregationLineCodes: 18,
};
const drift = (Object.keys(expected) as (keyof typeof counts)[]).filter(
  (key) => counts[key] !== expected[key],
);
if (drift.length > 0) {
  throw new Error(
    `count drift: ${drift.map((key) => `${key} = ${counts[key]} (expected ${expected[key]})`).join(', ')}`,
  );
}

const bundle = {
  provenance: {
    module: 'l10n_mz',
    odooCommit: '67611077d3ee',
    source: 'data/tax_report.xml',
  },
  counts,
  report: {
    xmlid: reportRecord.id,
    name: translated(textOf(reportRecord, 'name')),
    countryRef: refOf(reportRecord, 'country_id') || textOf(reportRecord, 'country_id'),
    rootReportRef: refOf(reportRecord, 'root_report_id') || textOf(reportRecord, 'root_report_id'),
    allowForeignVat:
      (evalOf(reportRecord, 'allow_foreign_vat') || textOf(reportRecord, 'allow_foreign_vat')) ===
      'True',
    availabilityCondition: textOf(reportRecord, 'availability_condition') || null,
    sequence: reportSequence,
    columns,
    lines,
  },
};

await Bun.write(outFile, `${formatJson(bundle)}\n`);
process.stdout.write(
  `wrote ${outFile}\nroots: ${roots.join(', ')}\n${JSON.stringify(counts, null, 2)}\n`,
);
