/**
 * One-off generator for the Lithuanian VAT declaration (FR0600) report
 * structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_lt tax report XML and
 * emits lib/report.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-lt/generate/report.ts
 *
 * Provenance:
 *   addons/l10n_lt/data/tax_report_data.xml (388 lines)
 *
 * Sequence and foldability follow Odoo's loader and model code, documented in
 * lib/report.ts. The generator asserts the audited record counts and every
 * formula reference, and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { LT_TAG_NAMES } from '../lib/bundle';
import {
  ltAggregationTerms,
  ltExternalFormula,
  ltTaxTagFormula,
  type LtAggregationTerm,
  type LtExternalFormula,
  type LtTaxTagFormula,
} from '../lib/report-formula';
import type {
  LtReportColumn,
  LtReportExpression,
  LtReportFoldability,
  LtReportLine,
  LtTaxReport,
} from '../lib/report';
import { boolOfEval, childRecords, evalOf, fieldOf, refOf, textOf, translatedOf } from './records';
import { parseXml, type XmlNode } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
// The pinned Odoo checkout is a sibling of the repository by default; set
// ODOO_OLD_DIR when it lives elsewhere.
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_lt');
const outFile = resolve(generatorDir, '../lib/report.json');

const SEQUENCE_MODELS = new Set(['account.report', 'account.report.column', 'account.report.line']);

/** Odoo's auto_sequence counter, per file, in document (pre-order) order. */
function assignSequences(odoo: XmlNode): Map<string, number> {
  const sequences = new Map<string, number>();
  let counter = 0;
  const visit = (node: XmlNode): void => {
    for (const child of node.children) {
      if (child.tag !== 'record') {
        visit(child);
        continue;
      }
      const id = child.attrs.id;
      if (id && SEQUENCE_MODELS.has(child.attrs.model ?? '')) {
        const explicit = fieldOf(child, 'sequence');
        if (explicit) sequences.set(id, Number(explicit.attrs.eval ?? explicit.text));
        else {
          counter += 10;
          sequences.set(id, counter);
        }
      }
      visit(child);
    }
  };
  visit(odoo);
  return sequences;
}

function buildExpression(record: XmlNode, lineXmlid: string): LtReportExpression {
  const xmlid = record.attrs.id ?? '';
  const engine = textOf(record, 'engine') ?? '';
  const formulaField = fieldOf(record, 'formula');
  const formula = formulaField ? (formulaField.attrs.eval ?? formulaField.text) : '';
  const subField = fieldOf(record, 'subformula');
  let subformula: string | null = null;
  if (subField) {
    if (subField.attrs.eval !== undefined) {
      subformula = ['False', 'None'].includes(subField.attrs.eval) ? null : subField.attrs.eval;
    } else {
      subformula = subField.text || null;
    }
  }
  const aggregationTerms: readonly LtAggregationTerm[] =
    engine === 'aggregation' ? ltAggregationTerms(formula) : [];
  const taxTag: LtTaxTagFormula | null = engine === 'tax_tags' ? ltTaxTagFormula(formula) : null;
  const external: LtExternalFormula | null =
    engine === 'external' ? ltExternalFormula(subformula) : null;
  return {
    xmlid,
    lineXmlid,
    label: textOf(record, 'label') ?? '',
    engine,
    formula,
    subformula,
    aggregationTerms,
    taxTag,
    external,
    references: {
      tags: taxTag ? [taxTag.name] : [],
      lineCodes: [...new Set(aggregationTerms.map((term) => term.lineCode))],
    },
  };
}

function buildColumn(record: XmlNode, sequences: Map<string, number>): LtReportColumn {
  const xmlid = record.attrs.id ?? '';
  return {
    xmlid,
    sequence: sequences.get(xmlid) ?? 0,
    name: translatedOf(record, 'name'),
    expressionLabel: textOf(record, 'expression_label') ?? '',
    // account.report.column.figure_type default.
    figureType: textOf(record, 'figure_type') ?? 'monetary',
  };
}

function buildLines(
  record: XmlNode,
  parentXmlid: string | null,
  parentLevel: number,
  sequences: Map<string, number>,
  out: LtReportLine[],
): void {
  const xmlid = record.attrs.id ?? '';
  // _compute_hierarchy_level (account_report.py:468-475): a root is 1 and a
  // child is its parent plus 2 (the parent is never 0 here).
  const hierarchyLevel = parentXmlid === null ? 1 : parentLevel + 2;
  const expressions = childRecords(record, 'expression_ids').map((child) =>
    buildExpression(child, xmlid),
  );
  const children = childRecords(record, 'children_ids');
  const hasAggregate = expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  // _compute_foldability (account_report.py:490-502) with no groupby.
  const foldability: LtReportFoldability =
    children.length > 0 || !hasAggregate ? 'always_unfolded' : 'never_unfolded';
  out.push({
    xmlid,
    code: textOf(record, 'code') ?? '',
    name: translatedOf(record, 'name'),
    hierarchyLevel,
    parentXmlid,
    sequence: sequences.get(xmlid) ?? 0,
    foldability,
    expressions,
  });
  for (const child of children) {
    buildLines(child, xmlid, hierarchyLevel, sequences, out);
  }
}

function buildReport(odoo: XmlNode): LtTaxReport {
  const sequences = assignSequences(odoo);
  const report = odoo.children.find(
    (child) => child.tag === 'record' && child.attrs.model === 'account.report',
  );
  if (!report) throw new Error('no account.report record');
  const xmlid = report.attrs.id ?? '';
  const columns = childRecords(report, 'column_ids').map((child) => buildColumn(child, sequences));
  const lines: LtReportLine[] = [];
  for (const child of childRecords(report, 'line_ids')) {
    buildLines(child, null, 0, sequences, lines);
  }
  return {
    xmlid,
    name: translatedOf(report, 'name'),
    countryRef: refOf(report, 'country_id') ?? '',
    rootReportRef: refOf(report, 'root_report_id') ?? '',
    availabilityCondition: textOf(report, 'availability_condition') ?? '',
    allowForeignVat: boolOfEval(evalOf(report, 'allow_foreign_vat')) ?? false,
    sequence: sequences.get(xmlid) ?? 0,
    columns,
    lines,
  };
}

/** Structural cross-checks: references must resolve inside their report. */
function verifyReport(report: LtTaxReport): readonly string[] {
  const linesByCode = new Map<string, LtReportLine>();
  for (const line of report.lines) {
    if (linesByCode.has(line.code)) throw new Error(`duplicate line code ${line.code}`);
    linesByCode.set(line.code, line);
  }
  const knownTags = new Set<string>(LT_TAG_NAMES);
  const reportOnlyTags = new Set<string>();
  for (const line of report.lines) {
    const labels = new Set(line.expressions.map((expression) => expression.label));
    if (labels.size !== line.expressions.length) {
      throw new Error(`duplicate expression label on ${line.code}`);
    }
    for (const expression of line.expressions) {
      for (const term of expression.aggregationTerms) {
        const target = linesByCode.get(term.lineCode);
        if (!target) throw new Error(`unknown aggregation line ${term.lineCode}`);
        if (!target.expressions.some((expr) => expr.label === term.expressionLabel)) {
          throw new Error(`unknown aggregation label ${term.lineCode}.${term.expressionLabel}`);
        }
      }
      if (expression.taxTag) {
        if (!knownTags.has(expression.taxTag.name)) reportOnlyTags.add(expression.taxTag.name);
      }
      if (expression.engine === 'external' && !expression.external) {
        throw new Error(`unparsed external expression ${expression.xmlid}`);
      }
    }
  }
  return [...reportOnlyTags].sort();
}

const source = await Bun.file(resolve(l10nDir, 'data/tax_report_data.xml')).text();
const roots = parseXml(source);
const odoo = roots.find((node) => node.tag === 'odoo');
if (!odoo) throw new Error('no <odoo> root in tax_report_data.xml');
const report = buildReport(odoo);
const reportOnlyTags = verifyReport(report);

const expressions = report.lines.flatMap((line) => line.expressions);
const summary = {
  columns: report.columns.length,
  lines: report.lines.length,
  expressions: expressions.length,
  taxTags: expressions.filter((expression) => expression.engine === 'tax_tags').length,
  aggregation: expressions.filter((expression) => expression.engine === 'aggregation').length,
  external: expressions.filter((expression) => expression.engine === 'external').length,
  text: expressions.filter((expression) => expression.engine === 'text').length,
  reportOnlyTags: reportOnlyTags.length,
};
const expected = {
  columns: 1,
  lines: 31,
  expressions: 30,
  taxTags: 25,
  aggregation: 4,
  external: 1,
  text: 0,
  reportOnlyTags: 0,
};
for (const key of Object.keys(expected) as (keyof typeof summary)[]) {
  if (expected[key] !== 0 && summary[key] !== expected[key]) {
    throw new Error(`report count drift: ${key} = ${summary[key]}, expected ${expected[key]}`);
  }
}

const output = {
  provenance: {
    module: 'l10n_lt',
    odooCommit: '67611077d3ee',
    sources: ['data/tax_report_data.xml'],
  },
  reportOnlyTags,
  report,
};
await Bun.write(outFile, `${JSON.stringify(output, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(summary, null, 2)}\n`);
