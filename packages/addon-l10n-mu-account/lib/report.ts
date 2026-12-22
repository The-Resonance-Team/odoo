import { MuDataError } from './errors';
import { MU_REPORT_LINE_SOURCES } from './report-lines';
import type {
  MuReportColumn,
  MuReportExpression,
  MuReportExpressionSource,
  MuReportFoldability,
  MuReportLine,
  MuReportLineSource,
  MuReportReferences,
  MuTaxReport,
} from './report-types';

/**
 * The Mauritius VAT3 report structure (l10n_mu_account
 * data/tax_report-mu.xml): one account.report (mu_tax_report, a child of
 * account.generic_tax_report), 3 columns, 37 lines and 44 expressions.
 *
 * The source rows are in report-lines.ts. This module derives the stored
 * values Odoo's XML loader and computes produce:
 *   - sequence: the XML root <odoo> has no auto_sequence attribute, so the
 *     loader never assigns one and every record keeps the Integer default 0
 *     (odoo/tools/convert.py:628, 661-665; account_report.py:54, 441, 1048).
 *     This differs from l10n_vn, whose root sets auto_sequence="1".
 *   - hierarchyLevel: the field is stored readonly=False
 *     (account_report.py:424-431). An explicit XML value wins; otherwise
 *     _compute_hierarchy_level sets parent + 3 under a level-0 parent,
 *     parent + 2 otherwise, and 1 without a parent (account_report.py:468-475).
 *     Only the three top-level lines set it (0), so their children are 3 and
 *     their grandchildren 5.
 *   - foldability: _compute_foldability (account_report.py:489-502) with no
 *     groupby anywhere: children => always_unfolded, else any
 *     aggregation/external expression => never_unfolded, else
 *     always_unfolded.
 *
 * The header keeps the XML configuration plus the option filters Odoo
 * computes. The root generic_tax_report sets filter_multi_company
 * 'tax_units', allow_foreign_vat true and default_opening_date_filter
 * 'previous_return_period' (account/data/account_reports_data.xml:6-25), and
 * _compute_report_option_filter copies them to the child report
 * (account_report.py:236-251); the other booleans use the compute's declared
 * defaults.
 */

/** Odoo _get_tax_tags_domain (account_account_tag.py:87-95): lstrip('-'). */
function taxTagReferences(formula: string): readonly string[] {
  return [formula.replace(/^-+/, '')];
}

/** Odoo _get_aggregation_terms_details (account_report.py:969-993). */
function aggregationLineCodes(formula: string, subformula: string | null): readonly string[] {
  const codes: string[] = [];
  const add = (code: string): void => {
    if (code && !codes.includes(code)) codes.push(code);
  };
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    add(term.split('.')[0] ?? '');
  }
  if (subformula) {
    const match = /if_other_expr_(?:above|below)\((?<lineCode>.+)\.(?<exprLabel>.+),.+\)/.exec(
      subformula,
    );
    if (match?.groups) add(match.groups.lineCode);
  }
  return codes;
}

/** What one expression reads, following the model code for its engine. */
function referencesOf(
  engine: string,
  formula: string,
  subformula: string | null,
): MuReportReferences {
  if (engine === 'tax_tags') {
    return { tags: taxTagReferences(formula), lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    return { tags: [], lineCodes: aggregationLineCodes(formula, subformula), accountCodes: [] };
  }
  // external and text formulas are literal strings; no account_codes
  // expression exists in this report.
  return { tags: [], lineCodes: [], accountCodes: [] };
}

function buildExpressions(
  sources: readonly MuReportExpressionSource[],
): readonly MuReportExpression[] {
  return sources.map((source) => {
    const subformula = source.subformula ?? null;
    return {
      xmlid: source.xmlid,
      label: source.label,
      engine: source.engine,
      formula: source.formula,
      subformula,
      dateScope: source.dateScope ?? 'strict_range',
      carryoverTarget: source.carryoverTarget ?? null,
      figureType: source.figureType ?? null,
      sequence: 0,
      references: referencesOf(source.engine, source.formula, subformula),
    };
  });
}

/** Derives the stored hierarchy level and foldability of every source line. */
export function buildMuReportLines(
  sources: readonly MuReportLineSource[],
): readonly MuReportLine[] {
  const linesWithChildren = new Set(
    sources.flatMap((source) => (source.parentXmlid === null ? [] : [source.parentXmlid])),
  );
  const levelByXmlid = new Map<string, number>();
  return sources.map((source) => {
    let hierarchyLevel: number;
    if (source.hierarchyLevel !== undefined) {
      hierarchyLevel = source.hierarchyLevel;
    } else if (source.parentXmlid === null) {
      hierarchyLevel = 1;
    } else {
      const parentLevel = levelByXmlid.get(source.parentXmlid);
      if (parentLevel === undefined) {
        throw new MuDataError(
          'unknown_report_parent',
          `unknown_report_parent: ${source.xmlid} -> ${source.parentXmlid}`,
        );
      }
      hierarchyLevel = parentLevel + (parentLevel === 0 ? 3 : 2);
    }
    levelByXmlid.set(source.xmlid, hierarchyLevel);
    const expressions = buildExpressions(source.expressions);
    const aggregates = expressions.some(
      (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
    );
    const foldability: MuReportFoldability = linesWithChildren.has(source.xmlid)
      ? 'always_unfolded'
      : aggregates
        ? 'never_unfolded'
        : 'always_unfolded';
    return {
      xmlid: source.xmlid,
      code: source.code,
      name: source.name,
      parentXmlid: source.parentXmlid,
      hierarchyLevel,
      sequence: 0,
      foldability,
      expressions,
    };
  });
}

export const MU_REPORT_COLUMNS: readonly MuReportColumn[] = [
  {
    xmlid: 'mu_tr_col_percent',
    sequence: 0,
    name: 'Percent',
    expressionLabel: 'percent',
    figureType: 'percentage',
  },
  {
    xmlid: 'mu_tr_col_value',
    sequence: 0,
    name: 'Value',
    expressionLabel: 'value',
    figureType: 'monetary',
  },
  {
    xmlid: 'mu_tr_col_vat',
    sequence: 0,
    name: 'VAT',
    expressionLabel: 'vat',
    figureType: 'monetary',
  },
];

export const MU_TAX_REPORT: MuTaxReport = {
  xmlid: 'mu_tax_report',
  name: 'VAT3 Report',
  countryRef: 'base.mu',
  rootReportRef: 'account.generic_tax_report',
  sequence: 0,
  allowForeignVat: true,
  availabilityCondition: 'country',
  searchBar: false,
  loadMoreLimit: 500,
  defaultOpeningDateFilter: 'previous_return_period',
  filterDateRange: true,
  filterUnfoldAll: false,
  filterGrowthComparison: true,
  filterPeriodComparison: true,
  filterJournals: false,
  filterPartner: false,
  filterShowDraft: true,
  filterUnreconciled: false,
  filterMultiCompany: 'tax_units',
  columns: MU_REPORT_COLUMNS,
  lines: buildMuReportLines(MU_REPORT_LINE_SOURCES),
};
