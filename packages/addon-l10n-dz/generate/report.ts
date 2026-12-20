/**
 * One-off generator for the Algeria (l10n_dz) tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_dz/data/tax_report.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   L10N_DZ_DIR=/path/to/odoo-old/addons/l10n_dz bun run packages/addon-l10n-dz/generate/report.ts
 *
 * The XML holds one account.report, 4 account.report.column, 39
 * account.report.line and 98 account.report.expression records, nested through
 * the o2m fields column_ids / line_ids / children_ids / expression_ids. Nesting
 * sets the inverse parent_id (odoo/tools/convert.py:488), so the tree below is
 * the parent_id tree.
 *
 * <odoo> has no auto_sequence attribute, so Odoo's loader assigns no sequence
 * (odoo/tools/convert.py:628, :661-665, :472-475); the ORM default 0 remains and
 * the bundle records null ("not set").
 *
 * hierarchy_level is _compute_hierarchy_level (account_report.py:468-476):
 * a parent at level 0 adds 3, any other parent adds 2, a root is 1 - but the
 * XML writes 0 on the root and 1 on three sections, and an explicitly written
 * computed field keeps its value, so those four are taken verbatim.
 *
 * foldability is _compute_foldability (account_report.py:490-502) with no
 * groupby in this report: children => always_unfolded, else an
 * aggregation/external expression => never_unfolded, else always_unfolded.
 *
 * references follows the engine readers: tax_tags names the tag after
 * lstrip('-') (account_account_tag.py:87-95); aggregation terms are
 * re.split('[-+/*]', re.sub(r'[\\s()]', '', formula)) then line_code from each
 * non-numeric term (account_report.py:972-995); external formulas are literal
 * strings. account_codes does not occur in this report.
 */
import { resolve } from 'node:path';

import { parseXml, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = process.env.L10N_DZ_DIR ?? resolve(repoRoot, '../odoo-old/addons/l10n_dz');
const sourceFile = resolve(l10nDir, 'data/tax_report.xml');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

interface OdooRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly fields: Readonly<Record<string, string>>;
  readonly nested: Readonly<Record<string, readonly OdooRecord[]>>;
}

function toRecord(element: XmlElement): OdooRecord {
  const fields: Record<string, string> = {};
  const nested: Record<string, OdooRecord[]> = {};
  for (const child of element.children) {
    if (child.tag !== 'field') continue;
    const name = child.attributes['name'];
    if (!name) continue;
    const records = child.children.filter((grandchild) => grandchild.tag === 'record');
    if (records.length > 0) {
      nested[name] = records.map(toRecord);
    } else {
      fields[name] = child.attributes['ref'] ?? child.attributes['eval'] ?? child.text;
    }
  }
  const xmlid = element.attributes['id'];
  const model = element.attributes['model'];
  if (!xmlid || !model) throw new Error('XML record without id or model');
  return { xmlid, model, fields, nested };
}

function allRecords(records: readonly OdooRecord[], seen: OdooRecord[] = []): OdooRecord[] {
  for (const record of records) {
    seen.push(record);
    for (const children of Object.values(record.nested)) allRecords(children, seen);
  }
  return seen;
}

/** account_report.py:972-995: split on operators, keep line codes of non-numeric terms. */
function aggregationLineCodes(formula: string): string[] {
  const codes: string[] = [];
  const compact = formula.replace(/[\s()]/g, '');
  for (const term of compact.split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const code = term.split('.')[0] as string;
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

interface References {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

function referencesFor(engine: string, formula: string): References {
  const references: References = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') references.tags = [formula.replace(/^-+/, '')];
  if (engine === 'aggregation') references.lineCodes = aggregationLineCodes(formula);
  return references;
}

interface FlatLine {
  readonly record: OdooRecord;
  readonly parentXmlid: string | null;
  readonly hierarchyLevel: number;
}

function flattenLines(
  records: readonly OdooRecord[],
  parent: { xmlid: string; hierarchyLevel: number } | null,
  out: FlatLine[],
): void {
  for (const record of records) {
    const explicit = record.fields['hierarchy_level']
      ? Number(record.fields['hierarchy_level'])
      : null;
    const hierarchyLevel =
      explicit ??
      (parent === null ? 1 : parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2));
    out.push({ record, parentXmlid: parent?.xmlid ?? null, hierarchyLevel });
    flattenLines(record.nested['children_ids'] ?? [], { xmlid: record.xmlid, hierarchyLevel }, out);
  }
}

const document = parseXml(await Bun.file(sourceFile).text());
const topRecords = document.children.filter((child) => child.tag === 'record').map(toRecord);
const everyRecord = allRecords(topRecords);
const ofModel = (model: string): OdooRecord[] => everyRecord.filter((r) => r.model === model);

const reports = ofModel('account.report');
const columns = ofModel('account.report.column');
const lines: FlatLine[] = [];
flattenLines(
  topRecords
    .filter((record) => record.model === 'account.report')
    .flatMap((record) => record.nested['line_ids'] ?? []),
  null,
  lines,
);
const expressions = ofModel('account.report.expression');

// Counts asserted against the source file (docs/diff/l10n-dz.md).
const counts = {
  reports: reports.length,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
  taxTagsExpressions: expressions.filter((e) => e.fields['engine'] === 'tax_tags').length,
  aggregationExpressions: expressions.filter((e) => e.fields['engine'] === 'aggregation').length,
  externalExpressions: expressions.filter((e) => e.fields['engine'] === 'external').length,
  linesWithChildren: lines.filter((line) => (line.record.nested['children_ids'] ?? []).length > 0)
    .length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 4,
  lines: 39,
  expressions: 98,
  taxTagsExpressions: 62,
  aggregationExpressions: 30,
  externalExpressions: 6,
  linesWithChildren: 7,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const report = reports[0] as OdooRecord;
const translated = (record: OdooRecord): { en_US?: string; fr_FR?: string } => {
  const out: { en_US?: string; fr_FR?: string } = {};
  const english = record.fields['name'];
  const french = record.fields['name@fr'];
  if (english) out.en_US = english;
  if (french) out.fr_FR = french;
  return out;
};

const bundle = {
  xmlid: report.xmlid,
  name: translated(report),
  countryRef: report.fields['country_id'] ?? '',
  rootReportRef: report.fields['root_report_id'] ?? '',
  allowForeignVat: report.fields['allow_foreign_vat'] === 'True',
  availabilityCondition: report.fields['availability_condition'] ?? '',
  columns: columns.map((column) => ({
    xmlid: column.xmlid,
    name: translated(column),
    expressionLabel: column.fields['expression_label'] ?? '',
  })),
  lines: lines.map(({ record, parentXmlid, hierarchyLevel }) => {
    const lineExpressions = (record.nested['expression_ids'] ?? []).map((expression) => {
      const engine = expression.fields['engine'] ?? '';
      const formula = expression.fields['formula'] ?? '';
      return {
        xmlid: expression.xmlid,
        label: expression.fields['label'] ?? '',
        engine,
        formula,
        subformula: expression.fields['subformula'] || null,
        dateScope: expression.fields['date_scope'] || 'strict_range',
        carryoverTarget: expression.fields['carryover_target'] || null,
        references: referencesFor(engine, formula),
      };
    });
    const hasGroupby = Boolean(record.fields['groupby'] || record.fields['user_groupby']);
    const aggregates = lineExpressions.some(
      (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
    );
    const foldability =
      (record.nested['children_ids'] ?? []).length > 0
        ? 'always_unfolded'
        : hasGroupby && !aggregates
          ? 'foldable'
          : aggregates
            ? 'never_unfolded'
            : 'always_unfolded';
    return {
      xmlid: record.xmlid,
      code: record.fields['code'] || null,
      name: translated(record),
      parentXmlid,
      hierarchyLevel,
      foldability,
      expressions: lineExpressions,
    };
  }),
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
