import { TgChartError } from './errors';
import { TG_REPORT_COLUMNS, TG_REPORT_LINES } from './report-lines';
import type { TgReportEngine } from './report-spec';
import type { TgTranslatedText } from './types';

export type { TgReportEngine } from './report-spec';

/** Odoo's _compute_foldability result values (account_report.py:490-502). */
export type TgReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a report expression's formula reads. */
export interface TgReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/** One account.report.expression row. */
export interface TgReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: TgReportEngine;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: TgReportReferences;
}

/** One account.report.line row with its expressions. */
export interface TgReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TgTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: TgReportFoldability;
  readonly expressions: readonly TgReportExpression[];
}

/** One account.report.column row. */
export interface TgReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TgTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

/**
 * The TG VAT report structure.
 *
 * Only values the XML sets are kept: name en/fr, root report ref, country ref,
 * allow_foreign_vat, availability_condition, plus the derived sequence. Every
 * other account.report field is inherited from account.generic_tax_report or
 * left at its field default by Odoo and is not modelled here.
 */
export interface TgTaxReport {
  readonly xmlid: string;
  readonly name: TgTranslatedText;
  readonly rootReportRef: string;
  readonly countryRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly TgReportColumn[];
  readonly lines: readonly TgReportLine[];
}

const DEFAULT_DATE_SCOPE = 'strict_range';

/**
 * Tag name a tax_tags formula reads: `_get_tax_tags_domain` strips the leading
 * '-' (account/models/account_account_tag.py:87-95) and the tag mapper
 * normalizes whitespace (chart_template.py:1301).
 */
const taxTagName = (formula: string): string =>
  formula.trim().replace(/\s+/g, ' ').replace(/^-/, '');

/**
 * Line codes an aggregation formula reads, mirroring
 * _get_aggregation_terms_details (account/models/account_report.py:969-995):
 * remove whitespace and parentheses, split on + - * /, drop numeric terms,
 * then take the part before the '.' of each `line_code.expression_label` term.
 */
const aggregationLineCodes = (formula: string): readonly string[] => {
  const codes = new Set<string>();
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const [code] = term.split('.');
    if (code) codes.add(code);
  }
  return [...codes];
};

const referencesOf = (engine: TgReportEngine, formula: string): TgReportReferences => {
  if (engine === 'tax_tags') {
    return { tags: [taxTagName(formula)], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    return { tags: [], lineCodes: aggregationLineCodes(formula), accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
};

interface PreparedLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TgTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly expressions: readonly TgReportExpression[];
}

/**
 * Builds the lines in XML order with Odoo's computed fields.
 *
 * sequence: the XML sets none; Odoo's loader auto_sequence counter assigns
 * 10 to the report, 20 and 30 to the two columns and then 40, 50, ... to the
 * lines in document order (odoo/tools/convert.py:628, :662-666). Expressions
 * have no sequence field. hierarchy_level: the XML sets 0 on the three root
 * lines; children get the recursive compute value
 * (account_report.py:469-475): parent level 0 adds 3, any other parent adds 2,
 * and an unset root is 1. foldability: _compute_foldability
 * (account_report.py:490-502) with no groupby in this report.
 */
function prepareLines(): readonly PreparedLine[] {
  const prepared: PreparedLine[] = [];
  const byXmlid = new Map<string, PreparedLine>();
  const byCode = new Map<string, PreparedLine>();
  const seenExpressionXmlids = new Set<string>();
  TG_REPORT_LINES.forEach((spec, index) => {
    let hierarchyLevel = spec.hierarchyLevel;
    if (hierarchyLevel === undefined) {
      const parent = spec.parentXmlid === undefined ? undefined : byXmlid.get(spec.parentXmlid);
      if (spec.parentXmlid !== undefined && parent === undefined) {
        throw new TgChartError(
          'unknown_report_line',
          `unknown_report_line: ${spec.xmlid} parent ${spec.parentXmlid}`,
        );
      }
      hierarchyLevel =
        parent === undefined ? 1 : parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2);
    }
    const labels = new Set<string>();
    const expressions: TgReportExpression[] = spec.expressions.map((expr) => {
      if (seenExpressionXmlids.has(expr.xmlid)) {
        throw new TgChartError(
          'unknown_report_line',
          `duplicate report expression xmlid: ${expr.xmlid}`,
        );
      }
      if (labels.has(expr.label)) {
        throw new TgChartError(
          'unknown_report_line',
          `duplicate report expression label: ${spec.xmlid}.${expr.label}`,
        );
      }
      seenExpressionXmlids.add(expr.xmlid);
      labels.add(expr.label);
      return {
        xmlid: expr.xmlid,
        label: expr.label,
        engine: expr.engine,
        formula: expr.formula,
        subformula: expr.subformula ?? null,
        dateScope: expr.dateScope ?? DEFAULT_DATE_SCOPE,
        carryoverTarget: expr.carryoverTarget ?? null,
        references: referencesOf(expr.engine, expr.formula),
      };
    });
    if (byXmlid.has(spec.xmlid) || byCode.has(spec.code)) {
      throw new TgChartError('unknown_report_line', `duplicate report line: ${spec.code}`);
    }
    const line: PreparedLine = {
      xmlid: spec.xmlid,
      code: spec.code,
      name: spec.name,
      hierarchyLevel,
      parentXmlid: spec.parentXmlid ?? null,
      sequence: 40 + index * 10,
      expressions,
    };
    prepared.push(line);
    byXmlid.set(line.xmlid, line);
    byCode.set(line.code, line);
  });
  for (const line of prepared) {
    for (const expr of line.expressions) {
      for (const code of expr.references.lineCodes) {
        if (!byCode.has(code)) {
          throw new TgChartError(
            'unknown_report_line',
            `unknown_report_line: ${expr.xmlid} -> ${code}`,
          );
        }
      }
      if (expr.carryoverTarget === null) continue;
      if (!expr.label.startsWith('_carryover_')) {
        throw new TgChartError(
          'unknown_report_line',
          `carryover target on non _carryover_ label: ${expr.xmlid}`,
        );
      }
      const parts = expr.carryoverTarget.split('.');
      const [targetCode, targetLabel] = parts;
      if (
        parts.length !== 2 ||
        !targetCode ||
        !targetLabel ||
        !targetLabel.startsWith('_applied_carryover_')
      ) {
        throw new TgChartError(
          'unknown_report_line',
          `invalid carryover target: ${expr.xmlid} -> ${expr.carryoverTarget}`,
        );
      }
      const target = byCode.get(targetCode);
      if (!target || !target.expressions.some((candidate) => candidate.label === targetLabel)) {
        throw new TgChartError(
          'unknown_report_line',
          `unknown_report_line: ${expr.xmlid} -> ${expr.carryoverTarget}`,
        );
      }
    }
  }
  return prepared;
}

/** Applies _compute_foldability once the line tree is known. */
function withFoldability(lines: readonly PreparedLine[]): readonly TgReportLine[] {
  const parents = new Set(
    lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
  );
  return lines.map((line): TgReportLine => {
    const foldability: TgReportFoldability = parents.has(line.xmlid)
      ? 'always_unfolded'
      : line.expressions.some(
            (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
          )
        ? 'never_unfolded'
        : 'always_unfolded';
    return { ...line, foldability };
  });
}

const buildColumns = (): readonly TgReportColumn[] =>
  TG_REPORT_COLUMNS.map((column, index) => ({ ...column, sequence: 20 + index * 10 }));

/**
 * The structure of l10n_tg's VAT report (account_tax_report_data.xml:1-323).
 *
 * The report is shared by the tg and tg_syscebnl charts: both use the same
 * TG_* tax tag names.
 */
export const TG_TAX_REPORT: TgTaxReport = {
  xmlid: 'account_tax_report_tg',
  name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
  rootReportRef: 'account.generic_tax_report',
  countryRef: 'base.tg',
  allowForeignVat: true,
  availabilityCondition: 'country',
  sequence: 10,
  columns: buildColumns(),
  lines: withFoldability(prepareLines()),
};

/** Returns one report line by its code, or throws a typed error. */
export function tgReportLine(code: string): TgReportLine {
  const line = TG_TAX_REPORT.lines.find((candidate) => candidate.code === code);
  if (!line) throw new TgChartError('unknown_report_line', `unknown_report_line: ${code}`);
  return line;
}
