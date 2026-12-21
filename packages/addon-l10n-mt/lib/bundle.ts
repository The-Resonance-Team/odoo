// Malta chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_mt/data/template/account.account-mt.csv (481 accounts)
//   addons/l10n_mt/data/template/account.tax.group-mt.csv (4 tax groups)
//   addons/l10n_mt/data/template/account.fiscal.position-mt.csv (5 positions)
//   addons/l10n_mt/data/template/account.tax-mt.csv
//     (22 percent taxes, no group tax; 88 repartition lines: 4 per tax)
//   addons/l10n_mt/data/account_tax_report_data.xml (counts only here; the
//     structure is in report.ts)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface MtTranslatedText {
  readonly en_US?: string;
}

export interface MtAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: MtTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface MtTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MtTranslatedText;
  readonly countryCode: string;
}

export interface MtFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV leaves sequence empty. */
  readonly sequence: number;
  readonly name: MtTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface MtRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface MtTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly description: MtTranslatedText | null;
  readonly invoiceLabel: MtTranslatedText | null;
  readonly name: MtTranslatedText;
  /** Exact CSV decimal text (e.g. "18.0"). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  /** The taxes this tax replaces through a fiscal position (account_tax_alternatives). */
  readonly originalTaxXmlids: readonly string[];
  /** Odoo default false: the CSV has no include_base_amount column. */
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly MtRepartitionBundleRow[];
}

export interface MtBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly distinctTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

export interface MtReportCounts {
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagsExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
  readonly tagReferences: number;
  readonly lineCodeReferences: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: MtBundleCounts;
  reportCounts: MtReportCounts;
  tagNames: readonly string[];
  accounts: readonly MtAccountBundleRow[];
  taxGroups: readonly MtTaxGroupBundleRow[];
  fiscalPositions: readonly MtFiscalPositionBundleRow[];
  taxes: readonly MtTaxBundleRow[];
};

export const MT_PROVENANCE = bundle.provenance;
export const MT_COUNTS: MtBundleCounts = bundle.counts;
export const MT_REPORT_COUNTS: MtReportCounts = bundle.reportCounts;
/** Every distinct repartition tag name, sorted. */
export const MT_TAG_NAMES: readonly string[] = bundle.tagNames;
export const MT_ACCOUNTS: readonly MtAccountBundleRow[] = bundle.accounts;
export const MT_TAX_GROUPS: readonly MtTaxGroupBundleRow[] = bundle.taxGroups;
export const MT_FISCAL_POSITIONS: readonly MtFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const MT_TAXES: readonly MtTaxBundleRow[] = bundle.taxes;
