/**
 * One-off generator for the Belgium VAT Return report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * l10n_be/data/account_tax_report_data.xml and emits lib/report-bundle.json.
 * Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-be/generate/report.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to this repository.
 *
 * The XML sets no sequence: sequence reproduces Odoo's XML loader
 * auto_sequence counter (odoo/tools/convert.py:472-475, :628, :661-666), one
 * counter shared by every record of a model having a sequence field, in
 * document order. account.report.expression has no sequence field, so only
 * the report, its column and its lines consume numbers.
 *
 * foldability reproduces _compute_foldability
 * (addons/account/models/account_report.py:490-502): an explicit XML value
 * wins, else children => always_unfolded, else has_groupby without
 * aggregation/external => foldable, else any aggregation/external =>
 * never_unfolded, else always_unfolded. This report sets no groupby, so the
 * foldable branch is unreachable for lines without an explicit value.
 */
import { resolve } from 'node:path';

import type {
  Foldability,
  ReportColumn,
  ReportExpression,
  ReportLine,
  ReportReferences,
  TaxReport,
} from './report-types';
import type { BeTranslatedText } from './values';
import { childrenNamed, fieldText, parseXml, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_be');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const SEQUENCE_MODELS = new Set(['account.report', 'account.report.column', 'account.report.line']);

const source = await Bun.file(resolve(l10nDir, 'data/account_tax_report_data.xml')).text();
const document = parseXml(source);

/** Every record element in document order (pre-order depth-first). */
function records(root: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  const visit = (element: XmlElement): void => {
    if (element.name === 'record') out.push(element);
    for (const child of element.children) visit(child);
  };
  visit(root);
  return out;
}

const allRecords = records(document);
const sequenceByXmlid = new Map<string, number>();
let nextSequence = 0;
for (const record of allRecords) {
  const model = record.attrs['model'] ?? '';
  if (!SEQUENCE_MODELS.has(model)) continue;
  nextSequence += 10;
  sequenceByXmlid.set(record.attrs['id'] as string, nextSequence);
}

function translated(element: XmlElement, fieldName: string): BeTranslatedText {
  const out: { en_US?: string; fr?: string; nl?: string; de?: string } = {};
  const base = fieldText(element, fieldName);
  if (base) out.en_US = base;
  for (const lang of ['fr', 'nl', 'de'] as const) {
    const value = fieldText(element, `${fieldName}@${lang}`);
    if (value) out[lang] = value;
  }
  return out;
}

function intField(element: XmlElement, fieldName: string): number {
  const value = fieldText(element, fieldName);
  return value === null ? 0 : Number(value);
}

function refOf(element: XmlElement, fieldName: string): string {
  const field = element.children.find((c) => c.name === 'field' && c.attrs['name'] === fieldName);
  return field?.attrs['ref'] ?? field?.attrs['eval'] ?? '';
}

function references(engine: string, formula: string, subformula: string | null): ReportReferences {
  const tags: string[] = [];
  const lineCodes: string[] = [];
  const accountCodes: string[] = [];
  if (engine === 'tax_tags') {
    // _get_tax_tags_domain (account_account_tag.py:87-95): lstrip('-').
    tags.push(formula.replace(/^-+/, ''));
  } else if (engine === 'aggregation') {
    // _get_aggregation_terms_details, account_report.py:969-992.
    const withoutSpaces = formula.replace(/[\s()]/g, '');
    for (const term of withoutSpaces.split(/[-+/*]/)) {
      if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
      const dot = term.indexOf('.');
      lineCodes.push(term.slice(0, dot));
    }
    const other = subformula?.match(
      /^if_other_expr_(?:above|below)\((?<code>.+)[.](?<label>.+),.+\)$/,
    );
    if (other?.groups) lineCodes.push(other.groups['code'] as string);
  } else if (engine === 'account_codes') {
    accountCodes.push(formula);
  }
  return { tags, lineCodes, accountCodes };
}

const SHORTCUTS = [
  ['aggregation_formula', 'aggregation'],
  ['tax_tags_formula', 'tax_tags'],
  ['account_codes_formula', 'account_codes'],
  ['domain_formula', 'domain'],
  ['external_formula', 'external'],
] as const;

function expressionsOf(line: XmlElement): ReportExpression[] {
  const holder = line.children.find(
    (c) => c.name === 'field' && c.attrs['name'] === 'expression_ids',
  );
  const fromXml = (holder ? childrenNamed(holder, 'record') : []).map((expression) => {
    const formula = fieldText(expression, 'formula') ?? '';
    const subformula = fieldText(expression, 'subformula');
    const engine = fieldText(expression, 'engine') ?? 'text';
    return {
      xmlid: expression.attrs['id'] as string,
      label: fieldText(expression, 'label') ?? '',
      engine,
      formula,
      subformula,
      dateScope: fieldText(expression, 'date_scope') ?? 'strict_range',
      carryoverTarget: fieldText(expression, 'carryover_target'),
      references: references(engine, formula, subformula),
    };
  });
  // Formula shortcuts: _create_report_expression (account_report.py:589-625)
  // creates a balance expression with no XML id when the line carries one.
  const fromShortcuts: ReportExpression[] = [];
  for (const [field, engine] of SHORTCUTS) {
    const formula = fieldText(line, field);
    if (!formula) continue;
    fromShortcuts.push({
      xmlid: null,
      label: 'balance',
      engine,
      formula,
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: references(engine, formula, null),
    });
  }
  return [...fromXml, ...fromShortcuts];
}

function foldabilityOf(line: XmlElement, expressions: readonly ReportExpression[]): Foldability {
  const explicit = fieldText(line, 'foldability');
  if (explicit) return explicit as Foldability;
  if (line.children.some((c) => c.name === 'field' && c.attrs['name'] === 'children_ids')) {
    return 'always_unfolded';
  }
  if (expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}

function linesOf(parent: XmlElement, parentXmlid: string | null, fieldName: string): ReportLine[] {
  const holder = parent.children.find((c) => c.name === 'field' && c.attrs['name'] === fieldName);
  if (!holder) return [];
  return childrenNamed(holder, 'record').flatMap((line) => {
    const xmlid = line.attrs['id'] as string;
    const expressions = expressionsOf(line);
    return [
      {
        xmlid,
        code: fieldText(line, 'code'),
        name: translated(line, 'name'),
        hierarchyLevel: intField(line, 'hierarchy_level'),
        parentXmlid,
        sequence: sequenceByXmlid.get(xmlid) as number,
        foldability: foldabilityOf(line, expressions),
        expressions,
      },
      ...linesOf(line, xmlid, 'children_ids'),
    ];
  });
}

const reportRecord = allRecords.find((r) => r.attrs['model'] === 'account.report');
if (!reportRecord) throw new Error('no account.report record in the XML');

const columnHolder = reportRecord.children.find(
  (c) => c.name === 'field' && c.attrs['name'] === 'column_ids',
);
const columns: ReportColumn[] = (columnHolder ? childrenNamed(columnHolder, 'record') : []).map(
  (column) => ({
    xmlid: column.attrs['id'] as string,
    sequence: sequenceByXmlid.get(column.attrs['id'] as string) as number,
    name: translated(column, 'name'),
    expressionLabel: fieldText(column, 'expression_label') ?? '',
    // account.report.column.figure_type default, account_report.py:1051.
    figureType: fieldText(column, 'figure_type') ?? 'monetary',
  }),
);

const report: TaxReport = {
  xmlid: reportRecord.attrs['id'] as string,
  name: translated(reportRecord, 'name'),
  countryRef: refOf(reportRecord, 'country_id'),
  rootReportRef: refOf(reportRecord, 'root_report_id'),
  sequence: sequenceByXmlid.get(reportRecord.attrs['id'] as string) as number,
  allowForeignVat:
    reportRecord.children.find((c) => c.name === 'field' && c.attrs['name'] === 'allow_foreign_vat')
      ?.attrs['eval'] === 'True',
  availabilityCondition: fieldText(reportRecord, 'availability_condition'),
  columns,
  lines: linesOf(reportRecord, null, 'line_ids'),
};

const expressions = report.lines.flatMap((line) => line.expressions);
const tagReferences = new Set(expressions.flatMap((e) => e.references.tags));
const lineCodeReferences = new Set(expressions.flatMap((e) => e.references.lineCodes));
const lineCodes = new Set(report.lines.flatMap((l) => (l.code ? [l.code] : [])));

for (const code of lineCodeReferences) {
  if (!lineCodes.has(code)) throw new Error(`aggregation references unknown line code: ${code}`);
}

const counts = {
  reports: 1,
  columns: columns.length,
  lines: report.lines.length,
  expressions: expressions.length,
  taxTagsExpressions: expressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((e) => e.engine === 'aggregation').length,
  externalExpressions: expressions.filter((e) => e.engine === 'external').length,
  distinctTagReferences: tagReferences.size,
  distinctLineCodeReferences: lineCodeReferences.size,
};

const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 1,
  lines: 41,
  expressions: 58,
  taxTagsExpressions: 30,
  aggregationExpressions: 22,
  externalExpressions: 6,
  distinctTagReferences: 30,
  distinctLineCodeReferences: 20,
};
const drift = (Object.keys(expected) as (keyof typeof counts)[]).filter(
  (key) => counts[key] !== expected[key],
);
if (drift.length > 0) {
  const detail = drift
    .map((key) => `${key} = ${counts[key]} (expected ${expected[key]})`)
    .join(', ');
  throw new Error(`count drift: ${detail}`);
}

const bundle = {
  provenance: {
    module: 'l10n_be',
    odooCommit: '67611077d3ee',
    source: 'data/account_tax_report_data.xml',
  },
  counts,
  report,
};
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
