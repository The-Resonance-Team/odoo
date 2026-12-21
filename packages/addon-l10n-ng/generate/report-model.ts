/**
 * Normalization of the l10n_ng report XML into the committed report bundle.
 * Used by generate/report.ts; see its header for the provenance and the Odoo
 * semantics each rule reproduces.
 */
import { childrenOf, textOf, type XmlNode } from './xml';

interface XmlField {
  readonly text: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly records: readonly XmlRecord[];
}

export interface XmlRecord {
  readonly id: string;
  readonly model: string;
  readonly fields: readonly XmlField[];
}

interface ReportReferences {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

interface ReportExpression {
  readonly xmlid: string | null;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly figureType: string | null;
  readonly origin: 'xml' | 'shortcut';
  readonly references: ReportReferences;
}

interface ReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: { readonly en_US?: string };
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  readonly expressions: readonly ReportExpression[];
}

interface ReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: { readonly en_US?: string };
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface TaxReport {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string };
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly ReportColumn[];
  readonly lines: readonly ReportLine[];
}

function toRecord(node: XmlNode): XmlRecord {
  const fields: XmlField[] = [];
  for (const field of childrenOf(node, 'field')) {
    fields.push({
      text: textOf(field),
      attrs: field.attrs,
      records: childrenOf(field, 'record').map(toRecord),
    });
  }
  return { id: node.attrs.id ?? '', model: node.attrs.model ?? '', fields };
}

export function recordsOf(node: XmlNode): readonly XmlRecord[] {
  return childrenOf(node, 'record').map(toRecord);
}

function fieldOf(record: XmlRecord, name: string): XmlField | undefined {
  return record.fields.find((field) => field.attrs.name === name);
}

function textOfField(record: XmlRecord, name: string): string | null {
  const field = fieldOf(record, name);
  if (!field) return null;
  const text = field.text.trim();
  return text === '' ? null : field.text;
}

function refOf(record: XmlRecord, name: string): string | null {
  return fieldOf(record, name)?.attrs.ref ?? null;
}

function recordsOfField(record: XmlRecord, name: string): readonly XmlRecord[] {
  return fieldOf(record, name)?.records ?? [];
}

function translated(text: string): { en_US?: string } {
  return text ? { en_US: text } : {};
}

function evalBool(record: XmlRecord, name: string): boolean {
  const value = fieldOf(record, name)?.attrs.eval;
  return value === 'True' || value === '1';
}

function referencesFor(
  engine: string,
  formula: string,
  lineCodes: ReadonlySet<string>,
): ReportReferences {
  if (engine === 'tax_tags') {
    const normalized = formula.trim().replace(/\s+/g, ' ');
    return { tags: [normalized.replace(/^-/, '')], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    const codes = [...formula.matchAll(/([A-Za-z0-9_]+)\.[A-Za-z0-9_]+/g)].map(
      (match) => match[1] as string,
    );
    for (const code of codes) {
      if (!lineCodes.has(code)) throw new Error(`aggregation reads unknown line code ${code}`);
    }
    return { tags: [], lineCodes: [...new Set(codes)], accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

function toExpression(record: XmlRecord, lineCodes: ReadonlySet<string>): ReportExpression {
  const engine = textOfField(record, 'engine') ?? '';
  const formula = textOfField(record, 'formula') ?? '';
  return {
    xmlid: record.id,
    label: textOfField(record, 'label') ?? '',
    engine,
    formula,
    subformula: textOfField(record, 'subformula'),
    dateScope: textOfField(record, 'date_scope') ?? 'strict_range',
    carryoverTarget: textOfField(record, 'carryover_target'),
    figureType: textOfField(record, 'figure_type'),
    origin: 'xml',
    references: referencesFor(engine, formula, lineCodes),
  };
}

function shortcutExpressions(
  record: XmlRecord,
  lineCodes: ReadonlySet<string>,
): ReportExpression[] {
  const result: ReportExpression[] = [];
  const aggregation = textOfField(record, 'aggregation_formula');
  if (aggregation !== null) {
    const formula = aggregation.replace(/^[ \t\n]+/, '');
    result.push({
      xmlid: null,
      label: 'balance',
      engine: 'aggregation',
      formula,
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      figureType: null,
      origin: 'shortcut',
      references: referencesFor('aggregation', formula, lineCodes),
    });
  }
  const external = textOfField(record, 'external_formula');
  if (external !== null) {
    const formula = external === 'monetary' ? 'sum' : 'most_recent';
    const subformula = external === 'percentage' ? 'editable;rounding=0' : 'editable';
    result.push({
      xmlid: null,
      label: 'balance',
      engine: 'external',
      formula,
      subformula,
      dateScope: 'strict_range',
      carryoverTarget: null,
      figureType: external,
      origin: 'shortcut',
      references: { tags: [], lineCodes: [], accountCodes: [] },
    });
  }
  return result;
}

interface FlatLine {
  readonly record: XmlRecord;
  readonly parentXmlid: string | null;
  readonly level: number;
}

function flattenLines(
  records: readonly XmlRecord[],
  parentXmlid: string | null,
  parentLevel: number | null,
  out: FlatLine[],
): void {
  for (const record of records) {
    const explicit = textOfField(record, 'hierarchy_level');
    const level =
      explicit !== null
        ? Number(explicit)
        : parentLevel === null
          ? 1
          : parentLevel + (parentLevel === 0 ? 3 : 2);
    out.push({ record, parentXmlid, level });
    flattenLines(recordsOfField(record, 'children_ids'), record.id, level, out);
  }
}

function toLine(flat: FlatLine, lineCodes: ReadonlySet<string>): ReportLine {
  const { record } = flat;
  const expressions = [
    ...recordsOfField(record, 'expression_ids').map((exp) => toExpression(exp, lineCodes)),
    ...shortcutExpressions(record, lineCodes),
  ];
  const hasChildren = recordsOfField(record, 'children_ids').length > 0;
  const aggregates = expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  return {
    xmlid: record.id,
    code: textOfField(record, 'code') ?? '',
    name: translated(textOfField(record, 'name') ?? ''),
    hierarchyLevel: flat.level,
    parentXmlid: flat.parentXmlid,
    sequence: 0,
    foldability: hasChildren
      ? 'always_unfolded'
      : aggregates
        ? 'never_unfolded'
        : 'always_unfolded',
    expressions,
  };
}

export function toReport(record: XmlRecord): TaxReport {
  const flat: FlatLine[] = [];
  flattenLines(recordsOfField(record, 'line_ids'), null, null, flat);
  const lineCodes = new Set(flat.map((line) => textOfField(line.record, 'code') ?? ''));
  return {
    xmlid: record.id,
    name: translated(textOfField(record, 'name') ?? ''),
    countryRef: refOf(record, 'country_id') ?? '',
    rootReportRef: refOf(record, 'root_report_id') ?? '',
    allowForeignVat: evalBool(record, 'allow_foreign_vat'),
    availabilityCondition: textOfField(record, 'availability_condition') ?? '',
    sequence: 0,
    columns: recordsOfField(record, 'column_ids').map((column) => ({
      xmlid: column.id,
      sequence: 0,
      name: translated(textOfField(column, 'name') ?? ''),
      expressionLabel: textOfField(column, 'expression_label') ?? '',
      // account.report.column.figure_type default 'monetary' (account_report.py:1051).
      figureType: textOfField(column, 'figure_type') ?? 'monetary',
    })),
    lines: flat.map((line) => toLine(line, lineCodes)),
  };
}
