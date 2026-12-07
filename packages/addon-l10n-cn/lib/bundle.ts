// China chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_cn/data/template/account.tax-cn_common.csv
//     (62 taxes: 59 percent leaves + 3 group taxes; 242 repartition lines
//     counting the inline first line on each leaf tax row plus 183
//     continuation rows; 77 distinct repartition tag names; 6 filiation
//     links; 48 tax-alternative links; 59 tax-to-fiscal-position links)
//   addons/l10n_cn/data/template/account.tax.group-cn_common.csv (7 groups)
//   addons/l10n_cn/data/template/account.fiscal.position-cn_common.csv (4 positions)
//   addons/l10n_cn/data/template/account.account-cn_common.csv (89 accounts;
//     the loader creates only the tax-reference closure)
//   addons/l10n_cn/data/account_tax_report_data.xml is NOT parsed: it holds
//     only account.report rows (no account.account.tag), so it contributes
//     no tax tags.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface CnTranslatedText {
  readonly en_US?: string;
  readonly zh_CN?: string;
}

export interface CnAccountBundleRow {
  readonly xmlid: string;
  readonly name: CnTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  /** References an account.depreciation.model the closure loader does not create. */
  readonly depreciationModelXmlid: string | null;
}

export interface CnTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CnTranslatedText;
  readonly countryCode: string;
}

export interface CnFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CnTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Null for the Oversea position (no country). */
  readonly countryCode: string | null;
}

export interface CnRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  /** Explicit CSV value; null means Odoo computes it (see repartition.ts). */
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface CnTaxBundleRow {
  readonly xmlid: string;
  readonly name: CnTranslatedText;
  readonly description: CnTranslatedText | null;
  readonly invoiceLabel: CnTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** `active`; 14 "no invoice" taxes are inactive in the CSV. */
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly CnRepartitionBundleRow[];
}

export interface CnBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly filiationLinks: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: CnBundleCounts;
  accounts: readonly CnAccountBundleRow[];
  taxGroups: readonly CnTaxGroupBundleRow[];
  fiscalPositions: readonly CnFiscalPositionBundleRow[];
  taxes: readonly CnTaxBundleRow[];
  tagNames: readonly string[];
};

export const CN_PROVENANCE = bundle.provenance;
export const CN_COUNTS = bundle.counts;
export const CN_ACCOUNTS: readonly CnAccountBundleRow[] = bundle.accounts;
export const CN_TAX_GROUPS: readonly CnTaxGroupBundleRow[] = bundle.taxGroups;
export const CN_FISCAL_POSITIONS: readonly CnFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const CN_TAXES: readonly CnTaxBundleRow[] = bundle.taxes;
export const CN_TAG_NAMES: readonly string[] = bundle.tagNames;
