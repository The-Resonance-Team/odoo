// Mauritania chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_mr/data/template/account.account-mr.csv (613 accounts)
//   addons/l10n_mr/data/template/account.tax.group-mr.csv (4 groups)
//   addons/l10n_mr/data/template/account.tax-mr.csv
//     (15 percent taxes, 60 repartition lines, 9 distinct tag names,
//     7 tax-alternative links, 14 tax-to-fiscal-position links)
//   addons/l10n_mr/data/template/account.fiscal.position-mr.csv (2 positions)
//   addons/l10n_mr/data/template/account.depreciation.model-mr.csv (4 models)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface MrTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

export interface MrAccountBundleRow {
  readonly xmlid: string;
  readonly name: MrTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** References an account.depreciation.model row of this bundle. */
  readonly depreciationModelXmlid: string | null;
}

export interface MrTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MrTranslatedText;
  readonly countryCode: string;
}

export interface MrFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: MrTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Null for the Export position (no country). */
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface MrDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  /** Exact CSV integer text. */
  readonly methodNumber: string | null;
  /** Exact CSV integer text (months). */
  readonly methodPeriod: string | null;
  readonly methodProgressFactor: string | null;
}

export interface MrRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface MrTaxBundleRow {
  readonly xmlid: string;
  /** Exact CSV integer text. */
  readonly sequence: string | null;
  readonly name: MrTranslatedText;
  readonly description: MrTranslatedText | null;
  readonly invoiceLabel: MrTranslatedText | null;
  readonly priceInclude: boolean;
  /** Exact CSV decimal text. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** Null when the CSV leaves tax_scope empty. */
  readonly taxScope: string | null;
  readonly taxGroupXmlid: string | null;
  /** Taxes this one replaces (original_tax_ids; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly MrRepartitionBundleRow[];
}

export interface MrBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly depreciationModels: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
  readonly accountsWithDepreciationModel: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: MrBundleCounts;
  accounts: readonly MrAccountBundleRow[];
  taxGroups: readonly MrTaxGroupBundleRow[];
  fiscalPositions: readonly MrFiscalPositionBundleRow[];
  depreciationModels: readonly MrDepreciationModelBundleRow[];
  taxes: readonly MrTaxBundleRow[];
  tagNames: readonly string[];
};

export const MR_PROVENANCE = bundle.provenance;
export const MR_COUNTS = bundle.counts;
export const MR_ACCOUNTS: readonly MrAccountBundleRow[] = bundle.accounts;
export const MR_TAX_GROUPS: readonly MrTaxGroupBundleRow[] = bundle.taxGroups;
export const MR_FISCAL_POSITIONS: readonly MrFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const MR_DEPRECIATION_MODELS: readonly MrDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const MR_TAXES: readonly MrTaxBundleRow[] = bundle.taxes;
export const MR_TAG_NAMES: readonly string[] = bundle.tagNames;
