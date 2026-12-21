/**
 * One-off generator for the Morocco (l10n_ma) VAT report structure.
 *
 * Reads addons/l10n_ma/data/account_tax_report_data.xml from the pinned Odoo 20
 * source (67611077d3ee) and emits lib/report-bundle.json. Run from the
 * repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ma/generate/report.ts
 *
 * Sequence: the XML sets no sequence, so it reproduces Odoo's XML loader
 * auto_sequence counter (odoo/tools/convert.py:485-489, :655-660): one counter
 * shared by every record whose model has a sequence field, assigned in
 * conversion order. _tag_record creates a record before its one2many children
 * (convert.py:487-489), so order is depth-first document order: report 10,
 * columns 20-50, lines 60-1200.
 *
 * Foldability reproduces _compute_foldability
 * (addons/account/models/account_report.py:490-502) for a report without
 * groupby: children => always_unfolded, else aggregation/external =>
 * never_unfolded, else always_unfolded.
 *
 * References record what each verbatim formula reads:
 * - tax_tags: the tag name, exactly `formula.lstrip('-')`
 *   (_get_tax_tags_domain, account_account_tag.py:87-95);
 * - aggregation: distinct line codes of `code.label` terms
 *   (_get_aggregation_terms_details, account_report.py:972-995), including
 *   if_other_expr_(above|below) subformula targets;
 * - account_codes: none exist in this report, so none are extracted.
 */
import { resolve } from 'node:path';

import { childrenOf, parseXml, type XmlElement } from './xml';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const source = resolve(odooOld, 'addons/l10n_ma/data/account_tax_report_data.xml');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

interface RecordNode {
  readonly model: string;
  readonly xmlid: string;
  readonly fields: ReadonlyMap<string, { text: string; attrs: Readonly<Record<string, string>> }>;
  readonly subRecords: { field: string; node: RecordNode }[];
  sequence: number | null;
}

const order: RecordNode[] = [];

function collectRecords(container: XmlElement): RecordNode[] {
  const nodes: RecordNode[] = [];
  for (const record of childrenOf(container, 'record')) {
    const fields = new Map<string, { text: string; attrs: Readonly<Record<string, string>> }>();
    for (const field of childrenOf(record, 'field')) {
      if (childrenOf(field, 'record').length === 0) {
        fields.set(field.attrs.name ?? '', { text: field.text.trim(), attrs: field.attrs });
      }
    }
    const node: RecordNode = {
      model: record.attrs.model ?? '',
      xmlid: record.attrs.id ?? '',
      fields,
      subRecords: [],
      sequence: null,
    };
    order.push(node);
    nodes.push(node);
    for (const field of childrenOf(record, 'field')) {
      if (childrenOf(field, 'record').length === 0) continue;
      for (const child of collectRecords(field))
        node.subRecords.push({ field: field.attrs.name ?? '', node: child });
    }
  }
  return nodes;
}

const document = parseXml(await Bun.file(source).text());
const odoo = document.children.find((child) => child.tag === 'odoo');
if (!odoo) throw new Error(`no <odoo> root in ${source}`);
collectRecords(odoo);

let sequence = 0;
for (const node of order) {
  if (!SEQUENCED_MODELS.has(node.model)) continue;
  sequence += 10;
  node.sequence = sequence;
}

const text = (node: RecordNode, field: string): string => node.fields.get(field)?.text ?? '';
const attr = (node: RecordNode, field: string, name: string): string =>
  node.fields.get(field)?.attrs[name] ?? '';

function translated(node: RecordNode, field: string): { en_US?: string; fr?: string } {
  const out: { en_US?: string; fr?: string } = {};
  const base = text(node, field);
  const fr = text(node, `${field}@fr`);
  if (base) out.en_US = base;
  if (fr) out.fr = fr;
  return out;
}

function evalValue(value: string): string | boolean | number | null {
  if (value === 'True') return true;
  if (value === 'False') return false;
  if (/^-?\d+$/.test(value)) return Number(value);
  const quoted = /^'(.*)'$/.exec(value);
  if (quoted) return quoted[1] ?? null;
  return value || null;
}

function references(
  engine: string,
  formula: string,
  subformula: string,
): { tags: string[]; lineCodes: string[]; accountCodes: string[] } {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  if (engine === 'tax_tags') tags.push(formula.replace(/^-+/, ''));
  if (engine === 'aggregation') {
    const seen = new Set<string>();
    for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const code = term.split('.')[0] ?? '';
      if (seen.has(code)) continue;
      seen.add(code);
      lineCodes.push(code);
    }
    const subMatch = /if_other_expr_(above|below)\((?<lineCode>.+)\.(?<exprLabel>.+),.+\)/.exec(
      subformula,
    );
    const subCode = subMatch?.groups?.['lineCode'];
    if (subCode && !seen.has(subCode)) {
      seen.add(subCode);
      lineCodes.push(subCode);
    }
  }
  return { tags, lineCodes, accountCodes: [] };
}

const reportNode = order.find((node) => node.model === 'account.report');
if (!reportNode) throw new Error('no account.report record');

const parentOf = new Map<string, string>();
for (const line of order.filter((node) => node.model === 'account.report.line')) {
  for (const sub of line.subRecords) {
    if (sub.field === 'children_ids') parentOf.set(sub.node.xmlid, line.xmlid);
  }
}
const linesWithChildren = new Set(parentOf.values());

const expressionsOf = (line: RecordNode): RecordNode[] =>
  line.subRecords.filter((sub) => sub.field === 'expression_ids').map((sub) => sub.node);

interface ReportExpressionRow {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: { tags: string[]; lineCodes: string[]; accountCodes: string[] };
}

function expressionRow(node: RecordNode): ReportExpressionRow {
  const engine = text(node, 'engine');
  const formula = text(node, 'formula');
  const subformula = text(node, 'subformula');
  return {
    xmlid: node.xmlid,
    label: text(node, 'label'),
    engine,
    formula,
    subformula: subformula || null,
    dateScope: text(node, 'date_scope') || 'strict_range',
    carryoverTarget: text(node, 'carryover_target') || null,
    references: references(engine, formula, subformula),
  };
}

const lineNodes = order.filter((node) => node.model === 'account.report.line');
const lines = lineNodes.map((node) => {
  const expressions = expressionsOf(node).map(expressionRow);
  const hasGroupby = false;
  const foldability = linesWithChildren.has(node.xmlid)
    ? 'always_unfolded'
    : expressions.some((expr) => expr.engine === 'aggregation' || expr.engine === 'external')
      ? 'never_unfolded'
      : hasGroupby
        ? 'foldable'
        : 'always_unfolded';
  return {
    xmlid: node.xmlid,
    code: text(node, 'code'),
    name: translated(node, 'name'),
    hierarchyLevel: Number(text(node, 'hierarchy_level') || '0'),
    parentXmlid: parentOf.get(node.xmlid) ?? null,
    sequence: node.sequence,
    foldability,
    expressions,
  };
});

const columns = order
  .filter((node) => node.model === 'account.report.column')
  .map((node) => ({
    xmlid: node.xmlid,
    sequence: node.sequence,
    name: translated(node, 'name'),
    expressionLabel: text(node, 'expression_label'),
    figureType: text(node, 'figure_type') || 'monetary',
  }));

const allExpressions = lines.flatMap((line) => line.expressions);
const engineCount = (engine: string): number =>
  allExpressions.filter((expression) => expression.engine === engine).length;
const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: allExpressions.length,
  taxTagsExpressions: engineCount('tax_tags'),
  aggregationExpressions: engineCount('aggregation'),
  externalExpressions: engineCount('external'),
  taxTagReferences: new Set(allExpressions.flatMap((expression) => expression.references.tags))
    .size,
  lineCodeReferences: new Set(
    allExpressions.flatMap((expression) => expression.references.lineCodes),
  ).size,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 4,
  lines: 115,
  expressions: 198,
  taxTagsExpressions: 121,
  aggregationExpressions: 61,
  externalExpressions: 16,
  taxTagReferences: 121,
  lineCodeReferences: 105,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const lineCodes = new Set(lines.map((line) => line.code).filter((code) => code !== ''));
for (const expression of allExpressions) {
  for (const code of expression.references.lineCodes) {
    if (!lineCodes.has(code)) throw new Error(`dangling line code: ${expression.xmlid} -> ${code}`);
  }
}
if (new Set(lines.map((line) => line.xmlid)).size !== lines.length) {
  throw new Error('duplicate report line xmlid');
}

const report = {
  xmlid: reportNode.xmlid,
  name: translated(reportNode, 'name'),
  countryRef: attr(reportNode, 'country_id', 'ref'),
  rootReportRef: attr(reportNode, 'root_report_id', 'ref'),
  allowForeignVat: evalValue(attr(reportNode, 'allow_foreign_vat', 'eval')) === true,
  availabilityCondition: text(reportNode, 'availability_condition'),
  sequence: reportNode.sequence,
  loadMoreLimit: 500,
  searchBar: false,
  columns,
  lines,
};

const bundle = {
  provenance: {
    module: 'l10n_ma',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
