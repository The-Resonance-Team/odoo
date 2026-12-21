/**
 * One-off generator for the Korea VAT report structures.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_kr report XML and
 * emits lib/reports.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-kr/generate/report.ts
 *
 * Provenance:
 *   addons/l10n_kr/data/general_tax_report.xml
 *   addons/l10n_kr/data/simplified_tax_report.xml
 *
 * Sequence and foldability follow Odoo's loader and model code, documented in
 * lib/report.ts. The generator asserts the audited record counts and every
 * formula reference, and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { KR_TAG_NAMES, KR_TAGS } from '../lib/bundle';
import { isKrMoveIssuanceType, L10N_KR_MOVE_ISSUANCE_TYPES } from '../lib/issuance';
import {
  krAggregationTerms,
  krExternalFormula,
  krTaxTagFormula,
  parseKrDomainLiteral,
} from '../lib/report-formula';
import type {
  KrReportColumn,
  KrReportExpression,
  KrReportFoldability,
  KrReportLine,
  KrTaxReport,
} from '../lib/report';
import { boolOfEval, childRecords, evalOf, fieldOf, refOf, textOf, translatedOf } from './records';
import { parseXml, type XmlNode } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
// The pinned Odoo checkout is a sibling of the repository by default; set
// ODOO_OLD_DIR when it lives elsewhere.
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_kr');
const outFile = resolve(generatorDir, '../lib/reports.json');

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

function buildExpression(record: XmlNode, lineXmlid: string): KrReportExpression {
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
  return {
    xmlid,
    lineXmlid,
    label: textOf(record, 'label') ?? '',
    engine,
    formula,
    subformula,
    domain: engine === 'domain' ? parseKrDomainLiteral(formula) : [],
    aggregationTerms: engine === 'aggregation' ? krAggregationTerms(formula) : [],
    taxTag: engine === 'tax_tags' ? krTaxTagFormula(formula) : null,
    external: engine === 'external' ? krExternalFormula(subformula) : null,
  };
}

function buildColumn(record: XmlNode, sequences: Map<string, number>): KrReportColumn {
  const xmlid = record.attrs.id ?? '';
  return {
    xmlid,
    sequence: sequences.get(xmlid) ?? 0,
    name: translatedOf(record, 'name'),
    expressionLabel: textOf(record, 'expression_label') ?? '',
    figureType: textOf(record, 'figure_type') ?? 'monetary',
  };
}

function buildLines(
  record: XmlNode,
  parentXmlid: string | null,
  sequences: Map<string, number>,
  out: KrReportLine[],
): void {
  const xmlid = record.attrs.id ?? '';
  const expressions = childRecords(record, 'expression_ids').map((child) =>
    buildExpression(child, xmlid),
  );
  const children = childRecords(record, 'children_ids');
  const hasAggregate = expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  const foldability: KrReportFoldability =
    children.length > 0 || !hasAggregate ? 'always_unfolded' : 'never_unfolded';
  out.push({
    xmlid,
    code: textOf(record, 'code') ?? '',
    name: translatedOf(record, 'name'),
    hierarchyLevel: Number(textOf(record, 'hierarchy_level') ?? '0'),
    parentXmlid,
    sequence: sequences.get(xmlid) ?? 0,
    foldability,
    expressions,
  });
  for (const child of children) buildLines(child, xmlid, sequences, out);
}

function buildReport(odoo: XmlNode): KrTaxReport {
  const sequences = assignSequences(odoo);
  const report = odoo.children.find(
    (child) => child.tag === 'record' && child.attrs.model === 'account.report',
  );
  if (!report) throw new Error('no account.report record');
  const xmlid = report.attrs.id ?? '';
  const columns = childRecords(report, 'column_ids').map((child) => buildColumn(child, sequences));
  const lines: KrReportLine[] = [];
  for (const child of childRecords(report, 'line_ids')) buildLines(child, null, sequences, lines);
  return {
    xmlid,
    name: translatedOf(report, 'name'),
    countryRef: refOf(report, 'country_id') ?? '',
    rootReportRef: refOf(report, 'root_report_id') ?? '',
    filterMultiCompany: textOf(report, 'filter_multi_company') ?? '',
    allowForeignVat: boolOfEval(evalOf(report, 'allow_foreign_vat')) ?? false,
    defaultOpeningDateFilter: textOf(report, 'default_opening_date_filter') ?? '',
    onlyTaxExigible: boolOfEval(evalOf(report, 'only_tax_exigible')) ?? false,
    activeFallback: boolOfEval(evalOf(report, 'active_fallback')),
    sequence: sequences.get(xmlid) ?? 0,
    columns,
    lines,
  };
}

/** Structural cross-checks: references must resolve inside their report. */
function verifyReport(report: KrTaxReport): void {
  const linesByCode = new Map<string, KrReportLine>();
  for (const line of report.lines) {
    if (linesByCode.has(line.code)) throw new Error(`duplicate line code ${line.code}`);
    linesByCode.set(line.code, line);
  }
  const knownIssuance = new Set<string>(L10N_KR_MOVE_ISSUANCE_TYPES.map((entry) => entry.value));
  const knownTags = new Set<string>([...KR_TAGS.map((tag) => tag.name), ...KR_TAG_NAMES]);
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      for (const filter of expression.domain) {
        if (filter.field === 'move_id.l10n_kr_issuance_type') {
          for (const value of typeof filter.value === 'string' ? [filter.value] : filter.value) {
            if (!knownIssuance.has(value) || !isKrMoveIssuanceType(value)) {
              throw new Error(`unknown issuance type ${value} in ${expression.xmlid}`);
            }
          }
        } else if (filter.field === 'tax_tag_ids') {
          for (const value of typeof filter.value === 'string' ? [filter.value] : filter.value) {
            if (!knownTags.has(value))
              throw new Error(`unknown tag ${value} in ${expression.xmlid}`);
          }
        } else {
          throw new Error(`unexpected domain field ${filter.field} in ${expression.xmlid}`);
        }
      }
      for (const term of expression.aggregationTerms) {
        const target = linesByCode.get(term.lineCode);
        if (!target) throw new Error(`unknown aggregation line ${term.lineCode}`);
        if (!target.expressions.some((expr) => expr.label === term.expressionLabel)) {
          throw new Error(`unknown aggregation label ${term.lineCode}.${term.expressionLabel}`);
        }
      }
      if (expression.taxTag && !knownTags.has(expression.taxTag.name)) {
        throw new Error(`unknown tax_tags name ${expression.taxTag.name}`);
      }
    }
  }
}

const files = ['data/general_tax_report.xml', 'data/simplified_tax_report.xml'];
const sources = await Promise.all(files.map((file) => Bun.file(resolve(l10nDir, file)).text()));
const reports: KrTaxReport[] = [];
for (const [index, file] of files.entries()) {
  const roots = parseXml(sources[index] as string);
  const odoo = roots.find((node) => node.tag === 'odoo');
  if (!odoo) throw new Error(`no <odoo> root in ${file}`);
  const report = buildReport(odoo);
  verifyReport(report);
  reports.push(report);
}

const count = (report: KrTaxReport, predicate: (expression: KrReportExpression) => boolean) =>
  report.lines.reduce((total, line) => total + line.expressions.filter(predicate).length, 0);

const summary = reports.map((report) => ({
  xmlid: report.xmlid,
  columns: report.columns.length,
  lines: report.lines.length,
  expressions: report.lines.reduce((total, line) => total + line.expressions.length, 0),
  domain: count(report, (expression) => expression.engine === 'domain'),
  aggregation: count(report, (expression) => expression.engine === 'aggregation'),
  external: count(report, (expression) => expression.engine === 'external'),
  taxTags: count(report, (expression) => expression.engine === 'tax_tags'),
  text: count(report, (expression) => expression.engine === 'text'),
}));

const expected = [
  {
    xmlid: 'l10n_kr_general_tp_vat',
    columns: 3,
    lines: 118,
    expressions: 195,
    domain: 27,
    aggregation: 52,
    external: 78,
    taxTags: 3,
    text: 35,
  },
  {
    xmlid: 'l10n_kr_simplified_tp_vat',
    columns: 4,
    lines: 105,
    expressions: 154,
    domain: 31,
    aggregation: 36,
    external: 49,
    taxTags: 1,
    text: 37,
  },
];
if (JSON.stringify(summary) !== JSON.stringify(expected)) {
  throw new Error(`report count drift:\n${JSON.stringify(summary, null, 2)}`);
}

const output = {
  provenance: {
    module: 'l10n_kr',
    odooCommit: '67611077d3ee',
    sources: files,
  },
  reports,
};
await Bun.write(outFile, `${JSON.stringify(output, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(summary, null, 2)}\n`);
