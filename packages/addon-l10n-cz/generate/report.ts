/**
 * One-off generator for the Czech VAT report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_cz/data/tax_report.xml and emits lib/report-bundle.json.
 *
 *   bun run packages/addon-l10n-cz/generate/report.ts /path/to/odoo-old
 *
 * The XML holds one account.report, 6 account.report.column, 66
 * account.report.line and 91 account.report.expression records, and no
 * auto_sequence attribute: Odoo's XML loader only assigns sequence numbers when
 * the root sets auto_sequence="1" (odoo/tools/convert.py:628,661-665), so every
 * sequence here is null and records order by id, i.e. document order.
 *
 * Field text is kept verbatim, as _eval_xml returns node.text unchanged for
 * char fields (odoo/tools/convert.py:150,223); multi-line formulas keep their
 * newlines and indentation.
 */
import { resolve } from 'node:path';

import { childElements, descendantElements, parseXml, textContent, type XmlElement } from './xml';

const odooOld = Bun.argv[2];
if (!odooOld) throw new Error('usage: bun run .../generate/report.ts <odoo-old checkout>');
const source = resolve(odooOld, 'addons/l10n_cz/data/tax_report.xml');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

const root = parseXml(await Bun.file(source).text());
const allRecords = descendantElements(root, 'record');
const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.line',
  'account.report.column',
]);
const sequenceByNode = new Map<XmlElement, number | null>();
let nextSequence = root.attributes['auto_sequence'] === '1' ? 10 : null;
for (const record of allRecords) {
  const model = record.attributes['model'] ?? '';
  if (nextSequence !== null && SEQUENCED_MODELS.has(model)) {
    sequenceByNode.set(record, nextSequence);
    nextSequence += 10;
  } else {
    sequenceByNode.set(record, null);
  }
}

const fieldNode = (record: XmlElement, name: string): XmlElement | undefined =>
  childElements(record, 'field').find((field) => field.attributes['name'] === name);

const rawValue = (
  record: XmlElement,
  name: string,
): string | boolean | number | null | undefined => {
  const field = fieldNode(record, name);
  if (!field) return undefined;
  const evalAttr = field.attributes['eval'];
  if (evalAttr !== undefined) {
    if (evalAttr === 'True') return true;
    if (evalAttr === 'False') return false;
    if (/^-?\d+$/.test(evalAttr)) return Number(evalAttr);
    return evalAttr;
  }
  if (field.attributes['ref'] !== undefined) return field.attributes['ref'];
  return textContent(field);
};

const textValue = (record: XmlElement, name: string): string | null => {
  const value = rawValue(record, name);
  return value === undefined || value === null ? null : String(value);
};

const boolValue = (record: XmlElement, name: string, fallback: boolean): boolean => {
  const value = rawValue(record, name);
  return value === undefined || value === null ? fallback : value === true || value === '1';
};

const numberValue = (record: XmlElement, name: string, fallback: number): number => {
  const value = rawValue(record, name);
  return value === undefined || value === null ? fallback : Number(value);
};

const translated = (record: XmlElement): { en_US?: string; cs_CZ?: string } => {
  const out: { en_US?: string; cs_CZ?: string } = {};
  const en = textValue(record, 'name');
  const cs = textValue(record, 'name@cs');
  if (en) out.en_US = en;
  if (cs) out.cs_CZ = cs;
  return out;
};

const nestedRecords = (record: XmlElement, field: string): XmlElement[] => {
  const node = fieldNode(record, field);
  return node ? childElements(node, 'record') : [];
};

const reportRecord = allRecords.find((record) => record.attributes['model'] === 'account.report');
if (!reportRecord) throw new Error('no account.report record');

// --- references read by a formula, following the model code ---
interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

function referencesOf(engine: string, formula: string, subformula: string | null): References {
  const references: References = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') {
    // account_account_tag.py:87-95: only leading '-' is stripped.
    references.tags.push(formula.replace(/^-+/, ''));
  } else if (engine === 'aggregation') {
    // account_report.py:969-992.
    const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
    for (const term of terms) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const dot = term.indexOf('.');
      if (dot > 0) references.lineCodes.push(term.slice(0, dot));
    }
    const ifOther = /if_other_expr_(?:above|below)\((?<line>.+)[.](?<expr>.+),.+\)/.exec(
      subformula ?? '',
    );
    if (ifOther?.groups?.['line']) references.lineCodes.push(ifOther.groups['line']);
  } else if (engine === 'account_codes') {
    // account_report.py:28-33, simplified: the CZ report has none.
    for (const term of formula.split(/[-+*/]/)) {
      const match = /^[\s(]*([A-Za-z\d.]*)/.exec(term);
      const prefix = match?.[1];
      if (prefix) references.accountCodes.push(prefix);
    }
  }
  return references;
}

// --- report header ---
const columns = nestedRecords(reportRecord, 'column_ids').map((record) => ({
  xmlid: record.attributes['id'] ?? '',
  sequence: sequenceByNode.get(record) ?? null,
  name: translated(record),
  expressionLabel: textValue(record, 'expression_label') ?? '',
  figureType: textValue(record, 'figure_type') ?? '',
}));

interface Line {
  xmlid: string;
  code: string;
  name: { en_US?: string; cs_CZ?: string };
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number | null;
  foldability: string;
  expressions: {
    xmlid: string;
    label: string;
    engine: string;
    formula: string;
    subformula: string | null;
    dateScope: string;
    carryoverTarget: string | null;
    references: References;
  }[];
}

const lines: Line[] = [];
const collectLines = (
  record: XmlElement,
  parent: { xmlid: string; level: number } | null,
): void => {
  const xmlid = record.attributes['id'] ?? '';
  const explicitLevel = rawValue(record, 'hierarchy_level');
  const hierarchyLevel =
    explicitLevel !== undefined && explicitLevel !== null
      ? Number(explicitLevel)
      : parent === null
        ? 1
        : parent.level + (parent.level === 0 ? 3 : 2);
  const expressions = nestedRecords(record, 'expression_ids').map((expression) => {
    const engine = textValue(expression, 'engine') ?? '';
    const formula = textValue(expression, 'formula') ?? '';
    const subformula = textValue(expression, 'subformula');
    return {
      xmlid: expression.attributes['id'] ?? '',
      label: textValue(expression, 'label') ?? '',
      engine,
      formula,
      subformula,
      dateScope: textValue(expression, 'date_scope') ?? 'strict_range',
      carryoverTarget: textValue(expression, 'carryover_target'),
      references: referencesOf(engine, formula, subformula),
    };
  });
  const hasChildren = nestedRecords(record, 'children_ids').length > 0;
  const aggregates = expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  // account_report.py:490-502; this report declares no groupby.
  const foldability = hasChildren
    ? 'always_unfolded'
    : aggregates
      ? 'never_unfolded'
      : 'always_unfolded';
  lines.push({
    xmlid,
    code: textValue(record, 'code') ?? '',
    name: translated(record),
    hierarchyLevel,
    parentXmlid: parent?.xmlid ?? null,
    sequence: sequenceByNode.get(record) ?? null,
    foldability,
    expressions,
  });
  for (const child of nestedRecords(record, 'children_ids')) {
    collectLines(child, { xmlid, level: hierarchyLevel });
  }
};

for (const line of nestedRecords(reportRecord, 'line_ids')) collectLines(line, null);

const report = {
  xmlid: reportRecord.attributes['id'] ?? '',
  name: translated(reportRecord),
  countryRef: textValue(reportRecord, 'country_id'),
  rootReportRef: textValue(reportRecord, 'root_report_id'),
  sequence: sequenceByNode.get(reportRecord) ?? null,
  searchBar: boolValue(reportRecord, 'search_bar', false),
  loadMoreLimit: numberValue(reportRecord, 'load_more_limit', 500),
  defaultOpeningDateFilter:
    textValue(reportRecord, 'default_opening_date_filter') ?? 'previous_month',
  availabilityCondition: textValue(reportRecord, 'availability_condition'),
  filterHierarchy: textValue(reportRecord, 'filter_hierarchy') ?? 'optional',
  filterDateRange: boolValue(reportRecord, 'filter_date_range', true),
  filterUnfoldAll: boolValue(reportRecord, 'filter_unfold_all', false),
  filterGrowthComparison: boolValue(reportRecord, 'filter_growth_comparison', true),
  filterPeriodComparison: boolValue(reportRecord, 'filter_period_comparison', true),
  filterJournals: boolValue(reportRecord, 'filter_journals', false),
  filterPartner: boolValue(reportRecord, 'filter_partner', false),
  filterShowDraft: boolValue(reportRecord, 'filter_show_draft', true),
  filterUnreconciled: boolValue(reportRecord, 'filter_unreconciled', false),
  filterMultiCompany: textValue(reportRecord, 'filter_multi_company') ?? 'selector',
  columns,
  lines,
};

const expressionCount = lines.reduce((n, line) => n + line.expressions.length, 0);
const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressionCount,
};
const expected = { reports: 1, columns: 6, lines: 66, expressions: 91 };
for (const [key, value] of Object.entries(expected)) {
  if (counts[key as keyof typeof counts] !== value) {
    throw new Error(
      `count drift for ${key}: expected ${value}, got ${counts[key as keyof typeof counts]}`,
    );
  }
}

// The committed JSON is formatted by the repo formatter; run `bun fmt` after
// regenerating so the data file stays lint-clean.
await Bun.write(outFile, JSON.stringify(report, null, 2) + '\n');
