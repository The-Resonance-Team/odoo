// United States accounting chart/tax bundle (generated once; never reads
// odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_us_account/data/template/account.account-us.csv (129 accounts,
//     no code column: code_digits is '0')
//   addons/l10n_us_account/data/template/account.tax.group-us.csv (23 groups)
//   addons/l10n_us_account/data/template/account.tax-us.csv (46 percent taxes:
//     23 sale + 23 purchase; 184 repartition lines: invoice/refund x base/tax)
//   addons/l10n_us_account/data/template/account.fiscal.position-us.csv
//     (2 fiscal positions)
//   addons/l10n_us_account/data/template/account.depreciation.model-us.csv
//     (6 depreciation models)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface UsTranslatedText {
  readonly en_US?: string;
}

export interface UsAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly active: boolean | null;
  readonly name: UsTranslatedText;
  readonly accountType: string;
  readonly description: UsTranslatedText | null;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly depreciationModelXmlid: string | null;
  /** Account product tags (account.account.tag), not tax tags. */
  readonly tagXmlids: readonly string[];
  /** Null: the US template has no account codes (code_digits '0'). */
  readonly code: string | null;
}

export interface UsTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: UsTranslatedText;
  readonly countryCode: string;
}

export interface UsFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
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
  /** Exact CSV sequence; null when absent (Odoo default 1). */
  readonly sequence: number | null;
  readonly name: UsTranslatedText;
  readonly description: UsTranslatedText | null;
  readonly invoiceLabel: UsTranslatedText | null;
  /** Exact CSV decimal text; null means Odoo's amount default 0.0. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly UsRepartitionBundleRow[];
}

export interface UsDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number | null;
  readonly methodPeriod: number | null;
  /** Exact CSV decimal text; null means Odoo's Float default 0.0. */
  readonly methodProgressFactor: string | null;
}

export interface UsBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly fiscalPositionLinks: number;
  readonly depreciationModels: number;
  readonly tagNames: number;
}

export interface UsBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface UsRawBundle {
  readonly provenance: UsBundleProvenance;
  readonly counts: UsBundleCounts;
  readonly accounts: readonly UsAccountBundleRow[];
  readonly taxGroups: readonly UsTaxGroupBundleRow[];
  readonly fiscalPositions: readonly UsFiscalPositionBundleRow[];
  readonly taxes: readonly UsTaxBundleRow[];
  readonly depreciationModels: readonly UsDepreciationModelBundleRow[];
}

const bundle = rawBundle as unknown as UsRawBundle;

export const US_PROVENANCE: UsBundleProvenance = bundle.provenance;
export const US_COUNTS: UsBundleCounts = bundle.counts;
export const US_ACCOUNTS: readonly UsAccountBundleRow[] = bundle.accounts;
export const US_TAX_GROUPS: readonly UsTaxGroupBundleRow[] = bundle.taxGroups;
export const US_FISCAL_POSITIONS: readonly UsFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const US_TAXES: readonly UsTaxBundleRow[] = bundle.taxes;
export const US_DEPRECIATION_MODELS: readonly UsDepreciationModelBundleRow[] =
  bundle.depreciationModels;
