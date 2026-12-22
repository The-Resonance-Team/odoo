// Guinea VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_gn/data/account_tax_report_data.xml (231 lines): one
// account.report (account_tax_report_gn), 2 account.report.column, 13
// account.report.line and 20 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The GN root <odoo> has no auto_sequence (unlike l10n_vn's), so the XML loader
// assigns no sequence and the Integer default 0 applies to the report, columns
// and lines (odoo/tools/convert.py:472-475, :622-628, :661-665); _order is
// 'sequence, id', so records keep document order.
// hierarchyLevel reproduces _compute_hierarchy_level (account_report.py:468-475):
// an explicit XML value wins (the three root lines set 0), otherwise a child is
// parent + 3 below a level-0 parent and parent + 2 deeper. foldability
// reproduces _compute_foldability (account_report.py:490-502): children =>
// always_unfolded, else aggregation/external => never_unfolded, else
// always_unfolded (no groupby in this report).
//
// references records what each verbatim formula reads: tax_tags formulas name
// a tax tag (leading '-' and whitespace normalized, account_account_tag.py:87-95),
// aggregation formulas are sums of line_code.expression_label terms
// (account_report.py:969-995); this report has no account_codes expression.
import type { GnTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type GnReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface GnReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

export interface GnReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range (account_report.py:694-705); the XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: GnReportReferences;
}

export interface GnReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: GnTranslatedText;
  readonly parentXmlid: string | null;
  /** No auto_sequence in the XML: the Integer default 0, ordered by id. */
  readonly sequence: number;
  readonly hierarchyLevel: number;
  readonly foldability: GnReportFoldability;
  readonly expressions: readonly GnReportExpression[];
}

export interface GnReportColumn {
  readonly xmlid: string;
  /** No auto_sequence in the XML: the Integer default 0, ordered by id. */
  readonly sequence: number;
  readonly name: GnTranslatedText;
  /** figureType is Odoo's monetary default (account_report.py:1051). */
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface GnTaxReport {
  readonly xmlid: string;
  readonly name: GnTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  /** No auto_sequence in the XML: the Integer default 0. */
  readonly sequence: number;
  readonly columns: readonly GnReportColumn[];
  readonly lines: readonly GnReportLine[];
}

export const GN_VAT_REPORT: GnTaxReport = rawReport as unknown as GnTaxReport;

/** An invariant violation found by verifyGnTaxReport. */
export type GnReportIssueCode =
  | 'duplicate_line_xmlid'
  | 'duplicate_line_code'
  | 'duplicate_expression_xmlid'
  | 'unknown_line_reference';

export interface GnReportIssue {
  readonly code: GnReportIssueCode;
  readonly detail: string;
}

/**
 * Checks the invariants the Odoo report loader relies on: line xmlids and
 * codes identify one line each (the _code_uniq SQL constraint,
 * account_report.py:462-465), expression xmlids are unique, and every
 * aggregation term names an existing line code. Returns every issue instead
 * of throwing.
 */
export function verifyGnTaxReport(report: GnTaxReport = GN_VAT_REPORT): readonly GnReportIssue[] {
  const issues: GnReportIssue[] = [];
  const lineXmlids = new Set<string>();
  const lineCodes = new Set<string>();
  for (const line of report.lines) {
    if (lineXmlids.has(line.xmlid)) {
      issues.push({ code: 'duplicate_line_xmlid', detail: line.xmlid });
    }
    lineXmlids.add(line.xmlid);
    if (lineCodes.has(line.code)) {
      issues.push({ code: 'duplicate_line_code', detail: line.code });
    }
    lineCodes.add(line.code);
  }
  const expressionXmlids = new Set<string>();
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      if (expressionXmlids.has(expression.xmlid)) {
        issues.push({ code: 'duplicate_expression_xmlid', detail: expression.xmlid });
      }
      expressionXmlids.add(expression.xmlid);
      for (const code of expression.references.lineCodes) {
        if (!lineCodes.has(code)) {
          issues.push({
            code: 'unknown_line_reference',
            detail: `${expression.xmlid} -> ${code}`,
          });
        }
      }
    }
  }
  return issues;
}
