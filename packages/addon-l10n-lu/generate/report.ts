/**
 * One-off generator for the l10n_lu tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) report XML in manifest
 * order and emits lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-lu/generate/report.ts
 *
 * Provenance: addons/l10n_lu/data/tax_report/{section_1,section_2,
 * sections_34,tax_report}.xml (__manifest__.py data order). Sequence values
 * reproduce odoo/tools/convert.py auto_sequence (generate/odoo-xml.ts);
 * hierarchy_level reproduces _compute_hierarchy_level
 * (account/models/account_report.py:463-470) when the XML sets none;
 * foldability reproduces _compute_foldability (account_report.py:490-502).
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseOdooData, type OdooRecord } from './odoo-xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_lu');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

/** __manifest__.py data order. */
const FILES = [
  'data/tax_report/section_1.xml',
  'data/tax_report/section_2.xml',
  'data/tax_report/sections_34.xml',
  'data/tax_report/tax_report.xml',
] as const;

type Translated = Record<string, string>;

interface References {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}
interface Expression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: References;
}
interface Line {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: Translated;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  readonly hideIfZero: boolean;
  readonly expressions: readonly Expression[];
}

interface Column {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: Translated;
  readonly expressionLabel: string;
  readonly figureType: string;
}

interface Report {
  readonly xmlid: string;
  readonly name: Translated;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number;
  readonly availabilityCondition: string | null;
  readonly allowForeignVat: boolean;
  readonly useSections: boolean;
  readonly filterMultiCompany: string | null;
  readonly filterHierarchy: string | null;
  readonly sectionReportXmlids: readonly string[];
  readonly columns: readonly Column[];
  readonly lines: readonly Line[];
}

const textOf = (rec: OdooRecord, name: string): string | null => {
  const value = rec.fields.get(name);
  return typeof value === 'string' && value !== '' ? value : null;
};

const boolOf = (rec: OdooRecord, name: string): boolean => rec.fields.get(name) === true;

const recordsOf = (rec: OdooRecord, name: string): readonly OdooRecord[] => {
  const value = rec.fields.get(name);
  return Array.isArray(value) && typeof value[0] === 'object'
    ? (value as readonly OdooRecord[])
    : [];
};

const translationsOf = (rec: OdooRecord, name: string): Translated => {
  const out: Translated = {};
  for (const [key, value] of rec.fields) {
    if (typeof value !== 'string' || !value) continue;
    if (key === name) out.en_US = value;
    else if (key.startsWith(name + '@')) out[key.slice(name.length + 1)] = value;
  }
  return out;
};

const sequenceOf = (rec: OdooRecord): number => Number(rec.fields.get('sequence') ?? 0);

function references(engine: string, formula: string, subformula: string | null): References {
  if (engine === 'tax_tags') {
    // _get_tax_tags_domain (account_account_tag.py:87-95): name = formula.lstrip('-').
    return { tags: [formula.replace(/^-+/, '')], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    // _get_aggregation_terms_details (account_report.py:972-995).
    const codes = new Set<string>();
    const cleaned = formula.replace(/[\s()]/g, '');
    for (const term of cleaned.split(/[-+/*]/)) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const code = term.split('.')[0];
      if (code) codes.add(code);
    }
    const conditional = subformula
      ? /^if_other_expr_(above|below)\((.+)[.](.+),.+\)$/.exec(subformula)
      : null;
    if (conditional?.[2]) codes.add(conditional[2]);
    return { tags: [], lineCodes: [...codes], accountCodes: [] };
  }
  if (engine === 'account_codes')
    throw new Error(`account_codes expression not expected: ${formula}`);
  return { tags: [], lineCodes: [], accountCodes: [] };
}

function expressionOf(rec: OdooRecord): Expression {
  const sub = rec.fields.get('subformula');
  const subformula = typeof sub === 'string' && sub !== '' ? sub : null;
  const engine = textOf(rec, 'engine') ?? '';
  const formula = textOf(rec, 'formula') ?? '';
  return {
    // Module data records are addressed as l10n_lu.<id>; the XML ref()s in
    // section_report_ids use that same full xmlid.
    xmlid: `l10n_lu.${rec.xmlid}`,
    label: textOf(rec, 'label') ?? '',
    engine,
    formula,
    subformula,
    dateScope: textOf(rec, 'date_scope') ?? 'strict_range',
    carryoverTarget: textOf(rec, 'carryover_target'),
    references: references(engine, formula, subformula),
  };
}

function columnOf(rec: OdooRecord): Column {
  return {
    xmlid: `l10n_lu.${rec.xmlid}`,
    sequence: sequenceOf(rec),
    name: translationsOf(rec, 'name'),
    expressionLabel: textOf(rec, 'expression_label') ?? '',
    figureType: textOf(rec, 'figure_type') ?? 'monetary',
  };
}

function linesOf(records: readonly OdooRecord[], parent: Line | null, out: Line[]): void {
  for (const rec of records) {
    const declared = rec.fields.get('hierarchy_level');
    const level =
      declared !== undefined
        ? Number(declared)
        : parent
          ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2)
          : 1;
    const childRecords = recordsOf(rec, 'children_ids');
    const expressions = recordsOf(rec, 'expression_ids').map(expressionOf);
    const foldability = childRecords.length
      ? 'always_unfolded'
      : expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')
        ? 'never_unfolded'
        : 'always_unfolded';
    const line: Line = {
      xmlid: `l10n_lu.${rec.xmlid}`,
      code: textOf(rec, 'code'),
      name: translationsOf(rec, 'name'),
      hierarchyLevel: level,
      parentXmlid: parent?.xmlid ?? null,
      sequence: sequenceOf(rec),
      foldability,
      hideIfZero: boolOf(rec, 'hide_if_zero'),
      expressions,
    };
    out.push(line);
    linesOf(childRecords, line, out);
  }
}

const sources = await Promise.all(FILES.map((file) => Bun.file(resolve(l10nDir, file)).text()));

const reports: Report[] = [];
for (const [index, file] of FILES.entries()) {
  const records = parseOdooData(sources[index] as string);
  if (records.length !== 1 || records[0]?.model !== 'account.report') {
    throw new Error(`expected exactly one account.report in ${file}`);
  }
  const rec = records[0];
  const lines: Line[] = [];
  linesOf(recordsOf(rec, 'line_ids'), null, lines);
  const sectionReports = rec.fields.get('section_report_ids');
  reports.push({
    xmlid: `l10n_lu.${rec.xmlid}`,
    name: translationsOf(rec, 'name'),
    countryRef: textOf(rec, 'country_id'),
    rootReportRef: textOf(rec, 'root_report_id'),
    sequence: sequenceOf(rec),
    availabilityCondition: textOf(rec, 'availability_condition'),
    allowForeignVat: boolOf(rec, 'allow_foreign_vat'),
    useSections: boolOf(rec, 'use_sections'),
    filterMultiCompany: textOf(rec, 'filter_multi_company'),
    filterHierarchy: textOf(rec, 'filter_hierarchy'),
    sectionReportXmlids: Array.isArray(sectionReports) ? (sectionReports as readonly string[]) : [],
    columns: recordsOf(rec, 'column_ids').map(columnOf),
    lines,
  });
}

const allLines = reports.flatMap((r) => r.lines);
const allExpressions = allLines.flatMap((l) => l.expressions);
const tagNames = [...new Set(allExpressions.flatMap((e) => e.references.tags))].sort();
const lineCodes = [...new Set(allExpressions.flatMap((e) => e.references.lineCodes))].sort();

const counts = {
  reports: reports.length,
  columns: reports.reduce((n, r) => n + r.columns.length, 0),
  lines: allLines.length,
  expressions: allExpressions.length,
  taxTagsExpressions: allExpressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: allExpressions.filter((e) => e.engine === 'aggregation').length,
  externalExpressions: allExpressions.filter((e) => e.engine === 'external').length,
  referencedTagNames: tagNames.length,
  referencedLineCodes: lineCodes.length,
};

const expected: Partial<Record<keyof typeof counts, number>> = {
  reports: 4,
  columns: 3,
  lines: 162,
  expressions: 134,
  taxTagsExpressions: 128,
  aggregationExpressions: 4,
  externalExpressions: 2,
  referencedTagNames: 128,
  referencedLineCodes: 13,
};
for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
  const want = expected[key];
  if (want !== undefined && counts[key] !== want) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${want}`);
  }
}

const lineCodesDefined = new Set(
  allLines.map((l) => l.code).filter((c): c is string => c !== null),
);
for (const code of lineCodes) {
  if (!lineCodesDefined.has(code))
    throw new Error(`aggregation references unknown line code ${code}`);
}
const reportXmlids = new Set(reports.map((r) => r.xmlid));
for (const report of reports) {
  for (const section of report.sectionReportXmlids) {
    if (!reportXmlids.has(section)) throw new Error(`unknown section report ${section}`);
  }
  const codes = report.lines.map((l) => l.code).filter((c) => c !== null);
  if (new Set(codes).size !== codes.length)
    throw new Error(`duplicate line code in ${report.xmlid}`);
  for (const line of report.lines) {
    const labels = line.expressions.map((e) => e.label);
    if (new Set(labels).size !== labels.length) {
      throw new Error(`duplicate expression label in ${line.xmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_lu',
    odooCommit: '67611077d3ee',
    files: FILES,
  },
  counts,
  tagNames,
  lineCodes,
  reports,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
