// DR Congo VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_cd/data/account_tax_report_data.xml (627 lines): one
// account.report (account_tax_report_cd), 1 account.report.column, 48
// account.report.line and 48 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML root has no auto_sequence attribute, unlike l10n_vn's report, so
// Odoo's XML loader assigns no sequence and every record keeps the Integer
// default 0 (odoo/tools/convert.py:628, :661-664); `autoSequence` records that.
// hierarchyLevel is the XML value when set, otherwise the precompute result
// from the parent (account/models/account_report.py:467-476). foldability is
// _compute_foldability (account_report.py:490-502); no groupby is set.
// Each expression records its verbatim formula and what the formula reads:
// tax tag names for tax_tags, line codes for aggregation, none for external
// (account_report.py:972-995; account/models/account_account_tag.py:87-95).
import { CdDataError } from './errors';
import rawReport from './report-bundle.json';

export type CdReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What one expression formula reads. */
export interface CdReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

export interface CdReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: aggregation, tax_tags or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: CdReportReferences;
}

export interface CdReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: { readonly en_US?: string; readonly fr?: string };
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: CdReportFoldability;
  readonly expressions: readonly CdReportExpression[];
}

export interface CdReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: { readonly en_US?: string; readonly fr?: string };
  readonly expressionLabel: string;
  /** Odoo default monetary when the XML sets none. */
  readonly figureType: string;
}

export interface CdTaxReport {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string; readonly fr?: string };
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  /** False: the XML root has no auto_sequence, so Odoo stores sequence 0 everywhere. */
  readonly autoSequence: boolean;
  readonly sequence: number;
  readonly columns: readonly CdReportColumn[];
  readonly lines: readonly CdReportLine[];
}

/** The validated CD VAT report structure. */
export const CD_TAX_REPORT: CdTaxReport = validateCdTaxReport(rawReport as unknown as CdTaxReport);

/**
 * Checks the structural invariants of a CD report: unique line codes and
 * xmlids, resolvable parents, aggregation and carryover targets, and a
 * non-empty tag or formula where the engine needs one. Returns the report
 * unchanged so the module constant is validated at import time.
 *
 * The uniqueness rules mirror the Odoo constraints
 * (account/models/account_report.py:_code_uniq, _line_label_uniq) and the
 * reference rules mirror the report engines' formula reading
 * (account_report.py:972-995).
 */
export function validateCdTaxReport(report: CdTaxReport): CdTaxReport {
  const lineXmlids = new Set<string>();
  const lineCodes = new Set<string>();
  for (const line of report.lines) {
    if (lineXmlids.has(line.xmlid)) {
      throw new CdDataError('unknown_report_reference', `duplicate line xmlid: ${line.xmlid}`);
    }
    if (lineCodes.has(line.code)) {
      throw new CdDataError('unknown_report_reference', `duplicate line code: ${line.code}`);
    }
    lineXmlids.add(line.xmlid);
    lineCodes.add(line.code);
  }
  for (const line of report.lines) {
    if (line.parentXmlid !== null && !lineXmlids.has(line.parentXmlid)) {
      throw new CdDataError(
        'unknown_report_reference',
        `unknown parent: ${line.xmlid} -> ${line.parentXmlid}`,
      );
    }
    for (const expression of line.expressions) {
      if (expression.formula === '') {
        throw new CdDataError('unknown_report_reference', `empty formula: ${expression.xmlid}`);
      }
      if (expression.engine === 'tax_tags' && expression.references.tags.length === 0) {
        throw new CdDataError(
          'unknown_report_reference',
          `tax_tags without a tag: ${expression.xmlid}`,
        );
      }
      for (const code of expression.references.lineCodes) {
        if (!lineCodes.has(code)) {
          throw new CdDataError(
            'unknown_report_reference',
            `unknown aggregation line: ${expression.xmlid} -> ${code}`,
          );
        }
      }
      if (expression.carryoverTarget !== null) {
        const target = expression.carryoverTarget.split('.')[0] ?? '';
        if (!lineCodes.has(target)) {
          throw new CdDataError(
            'unknown_report_reference',
            `unknown carryover line: ${expression.xmlid} -> ${target}`,
          );
        }
      }
    }
  }
  return report;
}
