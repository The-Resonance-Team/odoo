/**
 * One-off generator for the Bulgarian tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_bg/data/tax_report.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_PATH=/path/to/odoo-old bun run packages/addon-l10n-bg/generate/report.ts
 *
 * The XML loader semantics reproduced here:
 * - sequence: the file sets none, so Odoo's auto_sequence counter assigns
 *   10, 20, ... in document order, shared by every record whose model has a
 *   sequence field (account.report, account.report.column, account.report.line;
 *   account.report.expression has none): odoo/tools/convert.py:625-651.
 * - hierarchy level: _compute_hierarchy_level (account_report.py:468-475),
 *   a root is 1, a child is parent + (3 if parent is 0 else 2); an explicit
 *   XML value (readonly=False) wins.
 * - translated fields: name@bg is the bg_BG translation of name.
 * The emitted JSON is then formatted by the repo formatter (`bun fmt`).
 */
import { resolve } from 'node:path';

import { accountCodeTerms, aggregationTerms, taxTagReference } from '../lib/formula';
import { computeHierarchyLevel } from '../lib/report-rules';
import { odooRecords, recordField, stringField, type OdooRecord } from './xml';

export interface TranslatedText {
  en_US?: string;
  bg_BG?: string;
}

export interface ReportReferences {
  tags: string[];
  lineCodes: string[];
  accountCodes: string[];
}

export interface ReportExpression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  figureType: string | null;
  carryoverTarget: string | null;
  references: ReportReferences;
}

export interface ReportLine {
  xmlid: string;
  code: string | null;
  name: TranslatedText;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  aggregationFormula: string | null;
  expressions: ReportExpression[];
}

export interface ReportColumn {
  xmlid: string;
  name: TranslatedText;
  expressionLabel: string;
  figureType: string;
  sequence: number;
}

export interface TaxReport {
  xmlid: string;
  name: TranslatedText;
  countryRef: string;
  rootReportRef: string;
  allowForeignVat: boolean;
  availabilityCondition: string;
  sequence: number;
  columns: ReportColumn[];
  lines: ReportLine[];
}

const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

function odooOldDir(): string {
  const env = process.env.ODOO_OLD_PATH;
  const repoRoot = resolve(import.meta.dir, '../../..');
  return env ? resolve(env) : resolve(repoRoot, '../odoo-old');
}

/** Record then its nested records, depth first: XML document order. */
function flatten(record: OdooRecord, into: OdooRecord[] = []): OdooRecord[] {
  into.push(record);
  for (const value of record.fields.values()) {
    if (!Array.isArray(value)) continue;
    for (const child of value as readonly OdooRecord[]) flatten(child, into);
  }
  return into;
}

function translated(record: OdooRecord, field: string): TranslatedText {
  const text: TranslatedText = {};
  const en = record.fields.get(field);
  const bg = record.fields.get(`${field}@bg`);
  if (typeof en === 'string' && en !== '') text.en_US = en;
  if (typeof bg === 'string' && bg !== '') text.bg_BG = bg;
  return text;
}

function references(engine: string, formula: string): ReportReferences {
  const empty: ReportReferences = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') {
    return { ...empty, tags: [taxTagReference(formula).tagName] };
  }
  if (engine === 'aggregation') {
    return { ...empty, lineCodes: [...aggregationTerms(formula).keys()] };
  }
  if (engine === 'account_codes') {
    return { ...empty, accountCodes: accountCodeTerms(formula).map((term) => term.prefix) };
  }
  return empty;
}

function expressionOf(record: OdooRecord): ReportExpression {
  const engine = stringField(record, 'engine');
  const formula = stringField(record, 'formula');
  const figureType = stringField(record, 'figure_type');
  return {
    xmlid: record.id,
    label: stringField(record, 'label'),
    engine,
    formula,
    subformula: stringField(record, 'subformula') || null,
    dateScope: stringField(record, 'date_scope') || 'strict_range',
    figureType: figureType === '' ? null : figureType,
    carryoverTarget: stringField(record, 'carryover_target') || null,
    references: references(engine, formula),
  };
}

interface LineContext {
  readonly parentXmlid: string | null;
  readonly parentLevel: number | null;
}

function lineOf(
  record: OdooRecord,
  ctx: LineContext,
  sequence: (model: string) => number,
): ReportLine {
  const declared = stringField(record, 'hierarchy_level');
  const hierarchyLevel = computeHierarchyLevel(
    declared === '' ? null : Number(declared),
    ctx.parentLevel,
  );
  return {
    xmlid: record.id,
    code: stringField(record, 'code') || null,
    name: translated(record, 'name'),
    hierarchyLevel,
    parentXmlid: ctx.parentXmlid,
    sequence: sequence('account.report.line'),
    aggregationFormula: stringField(record, 'aggregation_formula') || null,
    expressions: recordField(record, 'expression_ids').map(expressionOf),
  };
}

export async function buildTaxReport(): Promise<TaxReport> {
  const file = resolve(odooOldDir(), 'addons/l10n_bg/data/tax_report.xml');
  const records = flatten(odooRecords(await Bun.file(file).text())[0] as OdooRecord);
  let counter = 0;
  const sequences = new Map<OdooRecord, number>();
  for (const record of records) {
    if (!SEQUENCED_MODELS.has(record.model)) continue;
    // convert.py next_sequence(): increment first, so the first value is 10.
    counter += 10;
    sequences.set(record, counter);
  }
  const report = records.find((record) => record.model === 'account.report');
  if (!report) throw new Error('tax_report.xml has no account.report');

  // The report record is first; assign its own sequence and its columns' from
  // the precomputed map, and lines in tree order through lineOf.
  const lines: ReportLine[] = [];
  const walkLines = (
    parent: OdooRecord | null,
    parentXmlid: string | null,
    parentLevel: number | null,
  ) => {
    const source =
      parent === null ? recordField(report, 'line_ids') : recordField(parent, 'children_ids');
    for (const record of source) {
      const line = lineOf(record, { parentXmlid, parentLevel }, (model) => {
        const value = sequences.get(record);
        if (value === undefined || model !== 'account.report.line') {
          throw new Error(`line ${record.id} has no sequence`);
        }
        return value;
      });
      lines.push(line);
      walkLines(record, record.id, line.hierarchyLevel);
    }
  };
  walkLines(null, null, null);

  const columns = recordField(report, 'column_ids').map((record): ReportColumn => ({
    xmlid: record.id,
    name: translated(record, 'name'),
    expressionLabel: stringField(record, 'expression_label'),
    figureType: stringField(record, 'figure_type') || 'monetary',
    sequence:
      sequences.get(record) ??
      (() => {
        throw new Error(`column ${record.id} has no sequence`);
      })(),
  }));

  const allowForeignVat = report.fields.get('allow_foreign_vat');
  const result: TaxReport = {
    xmlid: report.id,
    name: translated(report, 'name'),
    countryRef: stringField(report, 'country_id'),
    rootReportRef: stringField(report, 'root_report_id'),
    allowForeignVat: allowForeignVat === true,
    availabilityCondition: stringField(report, 'availability_condition'),
    sequence:
      sequences.get(report) ??
      (() => {
        throw new Error('report has no sequence');
      })(),
    columns,
    lines,
  };
  if (result.lines.length !== 40) throw new Error(`expected 40 lines, got ${result.lines.length}`);
  const expressions = result.lines.reduce((total, line) => total + line.expressions.length, 0);
  if (expressions !== 32) throw new Error(`expected 32 expressions, got ${expressions}`);
  if (result.columns.length !== 1) throw new Error('expected one column');
  return result;
}

if (import.meta.main) {
  const report = await buildTaxReport();
  const out = resolve(import.meta.dir, '../lib/report-bundle.json');
  await Bun.write(out, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`wrote ${out}\n`);
}
