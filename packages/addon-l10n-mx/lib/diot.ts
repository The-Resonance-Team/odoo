// Mexico DIOT tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_mx/data/account_report_diot.xml: one account.report
// (diot_report), 25 account.report.column, 1 account.report.line and 36
// account.report.expression records. Data lives in diot-bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
//
// DIOT is the only SAT report shipped by l10n_mx. The account.report engine
// that evaluates these expressions is not ported, so this is structure only.
import type { MxTranslatedText } from './bundle';
import rawReport from './diot-bundle.json';

/** Expression engines used by the DIOT report: tag matching and Odoo domains. */
export type MxDiotEngine = 'tax_tags' | 'domain';

export interface MxDiotColumn {
  readonly xmlid: string;
  readonly name: MxTranslatedText;
  /** Expression label this column displays. */
  readonly expressionLabel: string | null;
  readonly sequence: number;
}

export interface MxDiotExpression {
  readonly xmlid: string;
  readonly label: string | null;
  readonly engine: string;
  /** Verbatim XML formula: a tag name for tax_tags, an Odoo domain literal for domain. */
  readonly formula: string | null;
  readonly subformula: string | null;
}

export interface MxDiotLine {
  readonly xmlid: string;
  readonly name: MxTranslatedText;
  readonly hierarchyLevel: number;
  readonly foldability: string | null;
  readonly expressionXmlids: readonly string[];
}

export interface MxDiotReportHeader {
  readonly xmlid: string;
  readonly name: MxTranslatedText;
  readonly rootReportXmlid: string | null;
  readonly countryXmlid: string | null;
  readonly groupby: string | null;
  readonly filterShowDraft: boolean;
  readonly filterPeriodComparison: boolean;
  readonly loadMoreLimit: number;
  readonly filterUnfoldAll: boolean;
  readonly defaultOpeningDateFilter: string | null;
  readonly filterDateRange: boolean;
  readonly filterPartner: boolean;
  readonly filterMultiCompany: string | null;
  readonly availabilityCondition: string | null;
}

export interface MxDiotReport {
  readonly header: MxDiotReportHeader;
  readonly columns: readonly MxDiotColumn[];
  readonly lines: readonly MxDiotLine[];
  readonly expressions: readonly MxDiotExpression[];
}

/** A tax_tags formula as its tag name and sign. */
export interface MxDiotTagReference {
  readonly expressionLabel: string;
  readonly tagName: string;
  /** The formula starts with '-': the amount is subtracted. */
  readonly negated: boolean;
}

interface MxDiotRawBundle {
  readonly report: MxDiotReportHeader;
  readonly columns: readonly MxDiotColumn[];
  readonly lines: readonly MxDiotLine[];
  readonly expressions: readonly MxDiotExpression[];
}

const bundle = rawReport as unknown as MxDiotRawBundle;

/** The whole DIOT structure, in XML document order. */
export const MX_DIOT_REPORT: MxDiotReport = {
  header: bundle.report,
  columns: bundle.columns,
  lines: bundle.lines,
  expressions: bundle.expressions,
};

/** Column displaying an expression label, or null. Sequences are unique in DIOT. */
export function mxDiotColumnFor(expressionLabel: string): MxDiotColumn | null {
  return (
    MX_DIOT_REPORT.columns.find((column) => column.expressionLabel === expressionLabel) ?? null
  );
}

/** Expression by label, or null. Labels are unique across the DIOT line. */
export function mxDiotExpressionFor(label: string): MxDiotExpression | null {
  return MX_DIOT_REPORT.expressions.find((expression) => expression.label === label) ?? null;
}

/**
 * Every tax_tags formula as tag name plus sign, in document order. Odoo's
 * _get_tax_tags_domain strips the optional leading '-' and whitespace from
 * the formula (account_account_tag.py:87-95); no other normalization is done.
 */
export function mxDiotTagReferences(): readonly MxDiotTagReference[] {
  const references: MxDiotTagReference[] = [];
  for (const expression of MX_DIOT_REPORT.expressions) {
    if (expression.engine !== 'tax_tags' || expression.formula === null) continue;
    const formula = expression.formula.trim();
    const negated = formula.startsWith('-');
    references.push({
      expressionLabel: expression.label ?? '',
      tagName: (negated ? formula.slice(1) : formula).trim(),
      negated,
    });
  }
  return references;
}
