/**
 * One-off generator for the Uganda tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_ug/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ug/generate/report.ts
 *
 * The emitted JSON is formatted afterwards with `bun fmt` (repo formatter).
 *
 * The XML root is plain <odoo> (no auto_sequence), so every sequence field
 * keeps Odoo's Integer storage default 0 (odoo/orm/fields_numeric.py:32-33).
 * Hierarchy levels are the stored _compute_hierarchy_level values
 * (account_report.py:468-475): an explicit XML value wins, else
 * parent + 3 for a top-level parent and parent + 2 otherwise, else 1.
 * Foldability is _compute_foldability (account_report.py:490-502) with no
 * groupby configured. References follow the engine code: tax_tags formulas
 * name a tax tag (formula.lstrip('-'), account_account_tag.py:87-95),
 * aggregation formulas are sums of line_code.expression_label terms
 * (_get_aggregation_terms_details, account_report.py:972-995).
 */
import { resolve } from 'node:path';

import {
  boolEval,
  fieldEval,
  fieldRef,
  fieldsOf,
  fieldText,
  nestedRecords,
  numberText,
  refList,
  translated,
} from './odoo-fields';
import { childrenOf, parseXml, type XmlNode } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env['ODOO_OLD'] ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_ug/data/account_tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const doc = parseXml(await Bun.file(sourceFile).text());

interface References {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

interface ReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly figureType: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly documentOrder: number;
  readonly references: References;
}

interface ReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: { en_US?: string };
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  readonly documentOrder: number;
  readonly expressions: ReportExpression[];
  readonly children: ReportLine[];
}

interface ReportColumn {
  readonly xmlid: string;
  readonly name: { en_US?: string };
  readonly expressionLabel: string;
  readonly figureType: string;
  readonly sequence: number;
  readonly documentOrder: number;
}

interface Report {
  readonly xmlid: string;
  readonly name: { en_US?: string };
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly rootReportRef: string | null;
  readonly useSections: boolean;
  readonly sectionReportRefs: readonly string[];
  readonly sequence: number;
  readonly documentOrder: number;
  readonly columns: ReportColumn[];
  readonly lines: ReportLine[];
}

let order = 0;
const nextOrder = (): number => {
  order += 1;
  return order;
};

function referencesOf(engine: string, formula: string): References {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  const accountCodes: string[] = [];
  if (engine === 'tax_tags') {
    const tag = formula.replace(/^-+/, '');
    if (tag) tags.push(tag);
  } else if (engine === 'aggregation') {
    const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
    for (const term of terms) {
      if (!term) continue;
      if (/^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const lineCode = term.split('.')[0];
      if (lineCode && !lineCodes.includes(lineCode)) lineCodes.push(lineCode);
    }
  } else if (engine === 'account_codes') {
    if (formula) accountCodes.push(formula);
  }
  return { tags, lineCodes, accountCodes };
}

function expressionFrom(rec: XmlNode): ReportExpression {
  const fields = fieldsOf(rec);
  const engine = fieldText(fields, 'engine') ?? '';
  const formula = fieldText(fields, 'formula') ?? '';
  return {
    xmlid: rec.attrs['id'] ?? '',
    label: fieldText(fields, 'label') ?? '',
    engine,
    formula,
    subformula: fieldText(fields, 'subformula'),
    figureType: fieldText(fields, 'figure_type'),
    // account.report.expression.date_scope default strict_range
    // (account_report.py:694-707).
    dateScope: fieldText(fields, 'date_scope') ?? 'strict_range',
    carryoverTarget: fieldText(fields, 'carryover_target'),
    documentOrder: nextOrder(),
    references: referencesOf(engine, formula),
  };
}

const levelByXmlid = new Map<string, number>();

function lineFrom(rec: XmlNode, parentXmlid: string | null): ReportLine {
  const fields = fieldsOf(rec);
  const xmlid = rec.attrs['id'] ?? '';
  const documentOrder = nextOrder();
  const parentLevel = parentXmlid === null ? null : (levelByXmlid.get(parentXmlid) ?? null);
  const hierarchyLevel =
    numberText(fields, 'hierarchy_level') ??
    (parentLevel === null ? 1 : parentLevel + (parentLevel === 0 ? 3 : 2));
  levelByXmlid.set(xmlid, hierarchyLevel);
  const expressions = nestedRecords(fields, 'expression_ids').map(expressionFrom);
  const children = nestedRecords(fields, 'children_ids').map((child) => lineFrom(child, xmlid));
  const hasAggregationOrExternal = expressions.some(
    (expr) => expr.engine === 'aggregation' || expr.engine === 'external',
  );
  return {
    xmlid,
    code: fieldText(fields, 'code'),
    name: translated(fieldText(fields, 'name')),
    hierarchyLevel,
    parentXmlid,
    // Plain <odoo>: Integer storage default 0 for every sequence.
    sequence: numberText(fields, 'sequence') ?? 0,
    foldability:
      children.length > 0
        ? 'always_unfolded'
        : hasAggregationOrExternal
          ? 'never_unfolded'
          : 'always_unfolded',
    documentOrder,
    expressions,
    children,
  };
}

function columnFrom(rec: XmlNode): ReportColumn {
  const fields = fieldsOf(rec);
  return {
    xmlid: rec.attrs['id'] ?? '',
    name: translated(fieldText(fields, 'name')),
    expressionLabel: fieldText(fields, 'expression_label') ?? '',
    // account.report.column.figure_type default 'monetary' (account_report.py:1053).
    figureType: fieldText(fields, 'figure_type') ?? 'monetary',
    sequence: numberText(fields, 'sequence') ?? 0,
    documentOrder: nextOrder(),
  };
}

function reportFrom(rec: XmlNode): Report {
  const fields = fieldsOf(rec);
  const documentOrder = nextOrder();
  return {
    xmlid: rec.attrs['id'] ?? '',
    name: translated(fieldText(fields, 'name')),
    countryRef: fieldRef(fields, 'country_id'),
    allowForeignVat: boolEval(fields, 'allow_foreign_vat', false),
    availabilityCondition: fieldText(fields, 'availability_condition'),
    rootReportRef: fieldRef(fields, 'root_report_id'),
    useSections: boolEval(fields, 'use_sections', false),
    sectionReportRefs: refList(fieldEval(fields, 'section_report_ids')),
    sequence: numberText(fields, 'sequence') ?? 0,
    documentOrder,
    columns: nestedRecords(fields, 'column_ids').map(columnFrom),
    lines: nestedRecords(fields, 'line_ids').map((line) => lineFrom(line, null)),
  };
}

const topRecords = childrenOf(doc, 'odoo').flatMap((odoo) => childrenOf(odoo, 'record'));
const reports = topRecords.map((rec) => {
  if (rec.attrs['model'] !== 'account.report') {
    throw new Error(`unexpected top-level record ${rec.attrs['id']} (${rec.attrs['model']})`);
  }
  return reportFrom(rec);
});

const flattenLines = (lines: readonly ReportLine[]): ReportLine[] =>
  lines.flatMap((line) => [line, ...flattenLines(line.children)]);

const allLines = reports.flatMap((report) => flattenLines(report.lines));
const allExpressions = allLines.flatMap((line) => line.expressions);

const engineCounts: Record<string, number> = {};
for (const expr of allExpressions) {
  engineCounts[expr.engine] = (engineCounts[expr.engine] ?? 0) + 1;
}

const counts: Record<string, number> = {
  reports: reports.length,
  columns: reports.reduce((n, r) => n + r.columns.length, 0),
  lines: allLines.length,
  expressions: allExpressions.length,
  ...engineCounts,
};

const expected: Record<string, number> = {
  reports: 3,
  columns: 4,
  lines: 42,
  expressions: 62,
  tax_tags: 33,
  aggregation: 19,
  external: 10,
};
for (const key of Object.keys(expected)) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ug',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
    note: 'Plain <odoo>: no auto_sequence, so all sequence fields are 0.',
  },
  counts,
  reports,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
