// Mauritius chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_mu_account/data/template/account.account-mu.csv (42 accounts)
//   addons/l10n_mu_account/data/template/account.tax.group-mu.csv (2 tax groups)
//   addons/l10n_mu_account/data/template/account.fiscal.position-mu.csv (2 positions)
//   addons/l10n_mu_account/data/template/account.tax-mu.csv
//     (12 percent taxes, no group tax; 48 repartition lines: 4 per tax)
//   addons/l10n_mu_account/data/tax_report-mu.xml (counts only here; the
//     structure is in report.ts)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface MuTranslatedText {
  readonly en_US?: string;
}

export interface MuAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: MuTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** account-module tag xmlids the CSV links (account.account_tag_*). */
  readonly tagXmlids: readonly string[];
}

export interface MuTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MuTranslatedText;
  readonly countryCode: string;
}

export interface MuFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV leaves sequence empty. */
  readonly sequence: number;
  readonly name: MuTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface MuRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface MuTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly description: MuTranslatedText | null;
  readonly invoiceLabel: MuTranslatedText | null;
  readonly name: MuTranslatedText;
  /** Exact CSV decimal text (e.g. "15"). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  /** The taxes this tax replaces through a fiscal position (account_tax_alternatives). */
  readonly originalTaxXmlids: readonly string[];
  /** Odoo default false: the CSV has no include_base_amount column. */
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly MuRepartitionBundleRow[];
}

export interface MuBundleCounts {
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

export interface MuReportCounts {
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
  counts: MuBundleCounts;
  reportCounts: MuReportCounts;
  tagNames: readonly string[];
  accounts: readonly MuAccountBundleRow[];
  taxGroups: readonly MuTaxGroupBundleRow[];
  fiscalPositions: readonly MuFiscalPositionBundleRow[];
  taxes: readonly MuTaxBundleRow[];
};

export const MU_PROVENANCE = bundle.provenance;
export const MU_COUNTS: MuBundleCounts = bundle.counts;
export const MU_REPORT_COUNTS: MuReportCounts = bundle.reportCounts;
/** Every distinct repartition tag name, sorted. */
export const MU_TAG_NAMES: readonly string[] = bundle.tagNames;
export const MU_ACCOUNTS: readonly MuAccountBundleRow[] = bundle.accounts;
export const MU_TAX_GROUPS: readonly MuTaxGroupBundleRow[] = bundle.taxGroups;
export const MU_FISCAL_POSITIONS: readonly MuFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const MU_TAXES: readonly MuTaxBundleRow[] = bundle.taxes;
