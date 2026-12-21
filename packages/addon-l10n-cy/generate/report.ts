/**
 * One-off generator for the Cyprus VAT tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_cy/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-cy/generate/report.ts
 *
 * The pinned checkout is a sibling `odoo-old` of the repository by default;
 * set ODOO_OLD_ROOT to its path when it lives elsewhere.
 *
 * Sequences reproduce the XML loader auto_sequence counter (convert.py:473,
 * :662-666) and foldability _compute_foldability (account_report.py:490-502);
 * see lib/report.ts for the full rationale. References are what each formula
 * reads under the report engine's own parsing rules.
 */
import { resolve } from 'node:path';

import { translated } from './values';
import { parseXml, type XmlNode } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOldRoot, 'addons/l10n_cy/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const tree = parseXml(await Bun.file(sourceFile).text());
const odoo = tree.children.find((node) => node.tag === 'odoo');
if (!odoo) throw new Error('report XML has no odoo root element');
const topRecords = odoo.children.filter((node) => node.tag === 'record');

function field(record: XmlNode, name: string): XmlNode | undefined {
  return record.children.find((child) => child.tag === 'field' && child.attrs['name'] === name);
}

function fieldText(record: XmlNode, name: string): string {
  return field(record, name)?.text.trim() ?? '';
}

function fieldRef(record: XmlNode, name: string): string {
  return field(record, name)?.attrs['ref'] ?? '';
}

function fieldEval(record: XmlNode, name: string): string {
  return field(record, name)?.attrs['eval'] ?? '';
}

function innerRecords(record: XmlNode, name: string): XmlNode[] {
  return field(record, name)?.children.filter((child) => child.tag === 'record') ?? [];
}

function translatedField(record: XmlNode, name: string): ReturnType<typeof translated> {
  const row: Record<string, string> = {};
  for (const child of record.children) {
    const fieldName = child.attrs['name'] ?? '';
    if (fieldName === name || fieldName.startsWith(`${name}@`)) {
      row[fieldName] = child.text.trim();
    }
  }
  return translated(row, name);
}

interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

function referencesOf(engine: string, formula: string): References {
  const references: References = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') {
    const normalized = formula.trim().replace(/\s+/g, ' ');
    references.tags.push(normalized.replace(/^-/, ''));
  }
  if (engine === 'aggregation') {
    for (const term of formula.split(/[+-]/)) {
      const trimmed = term.trim();
      if (!trimmed) continue;
      const code = trimmed.split('.')[0]?.trim() ?? '';
      if (code && !references.lineCodes.includes(code)) references.lineCodes.push(code);
    }
  }
  return references;
}

// auto_sequence: one counter for the whole document, +10 per record whose
// model has a sequence field (the report, then each column, then each line).
let sequence = 0;
const nextSequence = (): number => {
  sequence += 10;
  return sequence;
};

const reportRecord = topRecords[0];
if (!reportRecord) throw new Error('report XML has no account.report record');

const reportSequence = nextSequence();
const columns = innerRecords(reportRecord, 'column_ids').map((column) => ({
  xmlid: column.attrs['id'] as string,
  sequence: nextSequence(),
  name: translatedField(column, 'name'),
  expressionLabel: fieldText(column, 'expression_label'),
  // account.report.column.figure_type default (account_report.py:1051).
  figureType: fieldText(column, 'figure_type') || 'monetary',
}));

const lines = innerRecords(reportRecord, 'line_ids').map((line) => {
  const lineSequence = nextSequence();
  const expressions = innerRecords(line, 'expression_ids').map((expression) => {
    const engine = fieldText(expression, 'engine');
    const formula = fieldText(expression, 'formula');
    return {
      xmlid: expression.attrs['id'] as string,
      label: fieldText(expression, 'label'),
      engine,
      formula,
      subformula: fieldText(expression, 'subformula') || null,
      // account.report.expression defaults (account_report.py:694-713).
      dateScope: fieldText(expression, 'date_scope') || 'strict_range',
      carryoverTarget: fieldText(expression, 'carryover_target') || null,
      // The XML writes the flag as element text (`False`), not an eval.
      greenOnPositive:
        (fieldText(expression, 'green_on_positive') ||
          fieldEval(expression, 'green_on_positive')) !== 'False',
      references: referencesOf(engine, formula),
    };
  });
  return {
    xmlid: line.attrs['id'] as string,
    code: fieldText(line, 'code'),
    name: translatedField(line, 'name'),
    hierarchyLevel: Number(fieldText(line, 'hierarchy_level') || '0'),
    parentXmlid: fieldRef(line, 'parent_id') || null,
    sequence: lineSequence,
    // _compute_foldability (account_report.py:490-502): no children and no
    // groupby in this report.
    foldability: expressions.some(
      (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
    )
      ? 'never_unfolded'
      : 'always_unfolded',
    expressions,
  };
});

const report = {
  xmlid: reportRecord.attrs['id'] as string,
  name: translatedField(reportRecord, 'name'),
  countryRef: fieldRef(reportRecord, 'country_id'),
  rootReportRef: fieldRef(reportRecord, 'root_report_id'),
  sequence: reportSequence,
  allowForeignVat: fieldEval(reportRecord, 'allow_foreign_vat') === 'True',
  availabilityCondition: fieldText(reportRecord, 'availability_condition') || null,
  columns,
  lines,
};

const expressions = lines.flatMap((line) => line.expressions);
const counts = {
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  taxTagsExpressions: expressions.filter((expression) => expression.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((expression) => expression.engine === 'aggregation')
    .length,
  externalExpressions: expressions.filter((expression) => expression.engine === 'external').length,
  textExpressions: expressions.filter((expression) => expression.engine === 'text').length,
  distinctTaxTagReferences: new Set(expressions.flatMap((expression) => expression.references.tags))
    .size,
};
process.stdout.write(`${JSON.stringify(counts, null, 2)}\n`);

const expected: Record<keyof typeof counts, number> = {
  columns: 1,
  lines: 13,
  expressions: 15,
  taxTagsExpressions: 11,
  aggregationExpressions: 3,
  externalExpressions: 1,
  textExpressions: 0,
  distinctTaxTagReferences: 11,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// The line tree is flat in this report: every line is top-level.
for (const line of lines) {
  if (line.parentXmlid !== null) {
    throw new Error(`unexpected parent_id on ${line.xmlid}: ${line.parentXmlid}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_cy',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n`);
