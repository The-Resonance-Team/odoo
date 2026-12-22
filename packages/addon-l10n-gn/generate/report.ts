/**
 * Builds the typed GN VAT report structure from the parsed
 * data/account_tax_report_data.xml records, reproducing the Odoo computes this
 * data triggers: sequence auto_sequence, hierarchy_level (_compute_hierarchy_level),
 * foldability (_compute_foldability) and formula references.
 */
import type { OdooXmlRecord } from './odoo-xml';
import { normalizeTag, type TranslatedText } from './values';

export interface ReportReferences {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

export interface ReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: ReportReferences;
}

export type ReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface ReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TranslatedText;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly hierarchyLevel: number;
  readonly foldability: ReportFoldability;
  readonly expressions: readonly ReportExpression[];
}

export interface ReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface TaxReport {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly ReportColumn[];
  readonly lines: readonly ReportLine[];
}

const textOf = (record: OdooXmlRecord, name: string): string | null => {
  const value = record.fields.get(name);
  return typeof value === 'string' && value !== '' ? value : null;
};

const refOf = (record: OdooXmlRecord, name: string): string | null => {
  const value = record.fields.get(name);
  return value !== undefined && typeof value === 'object' && 'ref' in value ? value.ref : null;
};

const evalOf = (record: OdooXmlRecord, name: string): string | null => {
  const value = record.fields.get(name);
  return value !== undefined && typeof value === 'object' && 'eval' in value ? value.eval : null;
};

const recordsOf = (record: OdooXmlRecord, name: string): readonly OdooXmlRecord[] => {
  const value = record.fields.get(name);
  return Array.isArray(value) ? value : [];
};

const translatedOf = (record: OdooXmlRecord): TranslatedText => {
  const en = textOf(record, 'name') ?? '';
  const fr = textOf(record, 'name@fr');
  return fr ? { en_US: en, fr_FR: fr } : { en_US: en };
};

/** Odoo engine references: tax_tags tags, aggregation line codes, no account codes in GN. */
function referencesOf(engine: string, formula: string): ReportReferences {
  if (engine === 'tax_tags') {
    return { tags: [normalizeTag(formula)], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    const lineCodes: string[] = [];
    for (const match of formula.matchAll(/([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)/g)) {
      const code = match[1] as string;
      if (!lineCodes.includes(code)) lineCodes.push(code);
    }
    return { tags: [], lineCodes, accountCodes: [] };
  }
  if (engine === 'text') return { tags: [], lineCodes: [], accountCodes: [] };
  throw new Error(`unported report engine ${engine}`);
}

const expressionOf = (record: OdooXmlRecord): ReportExpression => {
  const engine = textOf(record, 'engine') ?? '';
  const formula = textOf(record, 'formula') ?? '';
  return {
    xmlid: record.id,
    label: textOf(record, 'label') ?? '',
    engine,
    formula,
    subformula: textOf(record, 'subformula'),
    // No expression in this XML sets date_scope or carryover_target.
    dateScope: 'strict_range',
    carryoverTarget: null,
    references: referencesOf(engine, formula),
  };
};

interface RawLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TranslatedText;
  readonly parentXmlid: string | null;
  readonly hierarchyLevelXml: number | null;
  readonly expressions: readonly ReportExpression[];
}

export function buildReportBundle(records: readonly OdooXmlRecord[]): TaxReport {
  const reports = records.filter((record) => record.model === 'account.report');
  if (reports.length !== 1) throw new Error(`expected one account.report, got ${reports.length}`);
  const root = reports[0]!;

  const rawLines: RawLine[] = [];
  const visit = (record: OdooXmlRecord, parentXmlid: string | null): void => {
    if (record.model !== 'account.report.line') {
      throw new Error(`unexpected ${record.model} in a line tree`);
    }
    const level = textOf(record, 'hierarchy_level');
    rawLines.push({
      xmlid: record.id,
      code: textOf(record, 'code') ?? '',
      name: translatedOf(record),
      parentXmlid,
      hierarchyLevelXml: level === null ? null : Number(level),
      expressions: recordsOf(record, 'expression_ids').map(expressionOf),
    });
    for (const child of recordsOf(record, 'children_ids')) visit(child, record.id);
  };
  for (const line of recordsOf(root, 'line_ids')) visit(line, null);

  const byXmlid = new Map(rawLines.map((line) => [line.xmlid, line]));
  const levels = new Map<string, number>();
  const levelOf = (line: RawLine): number => {
    const cached = levels.get(line.xmlid);
    if (cached !== undefined) return cached;
    let level: number;
    if (line.hierarchyLevelXml !== null) {
      level = line.hierarchyLevelXml;
    } else if (line.parentXmlid === null) {
      // _compute_hierarchy_level (account_report.py:468-475).
      level = 1;
    } else {
      const parent = byXmlid.get(line.parentXmlid);
      if (!parent) throw new Error(`unknown parent ${line.parentXmlid}`);
      const parentLevel = levelOf(parent);
      level = parentLevel + (parentLevel === 0 ? 3 : 2);
    }
    levels.set(line.xmlid, level);
    return level;
  };

  const parents = new Set(
    rawLines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
  );
  const lines: ReportLine[] = rawLines.map((line) => ({
    xmlid: line.xmlid,
    code: line.code,
    name: line.name,
    parentXmlid: line.parentXmlid,
    // The root <odoo> has no auto_sequence: the loader assigns nothing and the
    // Integer default 0 applies (convert.py:622-628, :661-665, :472-475).
    sequence: 0,
    hierarchyLevel: levelOf(line),
    // _compute_foldability (account_report.py:490-502); no groupby in this report.
    foldability: parents.has(line.xmlid)
      ? 'always_unfolded'
      : line.expressions.some(
            (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
          )
        ? 'never_unfolded'
        : 'always_unfolded',
    expressions: line.expressions,
  }));

  const allowForeignVat = evalOf(root, 'allow_foreign_vat');
  if (allowForeignVat !== 'True' && allowForeignVat !== 'False') {
    throw new Error(`unexpected allow_foreign_vat ${allowForeignVat}`);
  }
  const rootReportRef = refOf(root, 'root_report_id');
  const countryRef = refOf(root, 'country_id');
  if (!rootReportRef || !countryRef) throw new Error('report is missing its root or country ref');

  return {
    xmlid: root.id,
    name: translatedOf(root),
    countryRef,
    rootReportRef,
    allowForeignVat: allowForeignVat === 'True',
    availabilityCondition: textOf(root, 'availability_condition') ?? '',
    sequence: 0,
    columns: recordsOf(root, 'column_ids').map((column) => ({
      xmlid: column.id,
      sequence: 0,
      name: translatedOf(column),
      expressionLabel: textOf(column, 'expression_label') ?? '',
      // figure_type default (account_report.py:1051).
      figureType: 'monetary',
    })),
    lines,
  };
}
