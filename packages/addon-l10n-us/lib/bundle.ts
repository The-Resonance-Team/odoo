// United States chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_us_account/data/template/account.tax-us.csv
//     (46 percent taxes: 23 sale + 23 purchase; 184 repartition lines
//     counting the inline first line on each tax row plus 138 continuation
//     rows; no tag column, no children, no originals)
//   addons/l10n_us_account/data/template/account.tax.group-us.csv (23 groups)
//   addons/l10n_us_account/data/template/account.fiscal.position-us.csv (2 positions)
//   addons/l10n_us_account/data/template/account.account-us.csv (129 accounts,
//     no code column: code_digits is '0'; the loader creates only the
//     tax-reference closure)
//   addons/l10n_us_account/data/tax_report.xml is counted only (1 report,
//     2 columns, no lines or expressions).
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface UsTranslatedText {
  readonly en_US?: string;
}

export interface UsAccountBundleRow {
  readonly xmlid: string;
  readonly name: UsTranslatedText;
  /** Null: the US template has no account codes (code_digits '0'). */
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
  /** Account/product tag xmlids (not tax tags); not created by this loader. */
  readonly tagXmlids: readonly string[];
}

export interface UsTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: UsTranslatedText;
  readonly countryCode: string;
}

export interface UsFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Null when the CSV has no sequence (Odoo Integer default). */
  readonly sequence: number | null;
  readonly name: UsTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface UsRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface UsTaxBundleRow {
  readonly xmlid: string;
  readonly name: UsTranslatedText;
  readonly description: UsTranslatedText | null;
  readonly invoiceLabel: UsTranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly UsRepartitionBundleRow[];
}

export interface UsBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly reportColumns: number;
  readonly reportLines: number;
  readonly reportExpressions: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: UsBundleCounts;
  accounts: readonly UsAccountBundleRow[];
  taxGroups: readonly UsTaxGroupBundleRow[];
  fiscalPositions: readonly UsFiscalPositionBundleRow[];
  taxes: readonly UsTaxBundleRow[];
};

export const US_PROVENANCE = bundle.provenance;
export const US_COUNTS = bundle.counts;
export const US_ACCOUNTS: readonly UsAccountBundleRow[] = bundle.accounts;
export const US_TAX_GROUPS: readonly UsTaxGroupBundleRow[] = bundle.taxGroups;
export const US_FISCAL_POSITIONS: readonly UsFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const US_TAXES: readonly UsTaxBundleRow[] = bundle.taxes;
