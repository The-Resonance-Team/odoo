// United Arab Emirates chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_ae/data/template/account.tax-ae.csv
//     (18 taxes: 17 percent leaves + 1 division tax; 76 repartition lines
//     counting the inline first line on each tax row plus continuation rows;
//     26 distinct repartition tag names; 8 tax-alternative links;
//     22 tax-to-fiscal-position links)
//   addons/l10n_ae/data/template/account.tax.group-ae.csv (5 groups)
//   addons/l10n_ae/data/template/account.fiscal.position-ae.csv (9 positions)
//   addons/l10n_ae/data/template/account.account-ae.csv (239 accounts)
//   addons/l10n_ae/data/template/account.depreciation.model-ae.csv (5 models)
//   addons/l10n_ae/data/l10n_ae_data.xml (1 country group: GCC-VAT)
//   addons/l10n_ae/data/account_tax_report_data.xml is parsed separately
//     into report-bundle.json (see report.ts).
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/**
 * Odoo translated text. `en_US` is the CSV msgid column; other keys are the
 * exact language suffix of a `field@lang` header (the AE account CSV uses
 * `name@ar_001` but `description@ar`, so both keys can appear).
 */
export interface AeTranslatedText {
  readonly en_US?: string;
  readonly ar_001?: string;
  readonly ar?: string;
}

export interface AeAccountBundleRow {
  readonly xmlid: string;
  readonly name: AeTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly active: boolean | null;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly parentXmlid: string | null;
  readonly description: AeTranslatedText | null;
  /** References an account.depreciation.model row of this bundle. */
  readonly depreciationModelXmlid: string | null;
}

export interface AeDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  /** Exact CSV decimal text; null when the CSV leaves it empty. */
  readonly methodProgressFactor: string | null;
}

export interface AeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: AeTranslatedText;
  readonly countryCode: string;
}

export interface AeFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: AeTranslatedText;
  readonly autoApply: boolean;
  /** Null for the Non-United Arab Emirates position (no country). */
  readonly countryCode: string | null;
  /** `state_ids` xmlids (base.state_ae_du, ...); empty for country-wide positions. */
  readonly stateXmlids: readonly string[];
}

export interface AeCountryGroupBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: AeTranslatedText;
  readonly countryCodes: readonly string[];
}

export interface AeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  /** Explicit CSV value; null means Odoo computes it (see account repartition.ts). */
  readonly useInTaxClosing: boolean | null;
}

export interface AeTaxBundleRow {
  readonly xmlid: string;
  readonly name: AeTranslatedText;
  readonly description: AeTranslatedText | null;
  readonly invoiceLabel: AeTranslatedText | null;
  /** Exact CSV decimal text; Odoo amount default 0.0 applies when null. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  /** Odoo default true: the AE tax CSV has no active column. */
  readonly active: boolean;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax, src = listed). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  /** `price_include_override`; null when absent (tax_included only on the import tax). */
  readonly priceIncludeOverride: string | null;
  readonly repartitionLines: readonly AeRepartitionBundleRow[];
}

export interface AeBundleCounts {
  readonly accountRows: number;
  readonly depreciationModels: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly countryGroups: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly divisionTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly filiationLinks: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: AeBundleCounts;
  accounts: readonly AeAccountBundleRow[];
  depreciationModels: readonly AeDepreciationModelBundleRow[];
  taxGroups: readonly AeTaxGroupBundleRow[];
  fiscalPositions: readonly AeFiscalPositionBundleRow[];
  countryGroups: readonly AeCountryGroupBundleRow[];
  taxes: readonly AeTaxBundleRow[];
  tagNames: readonly string[];
};

export const AE_PROVENANCE = bundle.provenance;
export const AE_COUNTS = bundle.counts;
export const AE_ACCOUNTS: readonly AeAccountBundleRow[] = bundle.accounts;
export const AE_DEPRECIATION_MODELS: readonly AeDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const AE_TAX_GROUPS: readonly AeTaxGroupBundleRow[] = bundle.taxGroups;
export const AE_FISCAL_POSITIONS: readonly AeFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const AE_COUNTRY_GROUPS: readonly AeCountryGroupBundleRow[] = bundle.countryGroups;
export const AE_TAXES: readonly AeTaxBundleRow[] = bundle.taxes;
export const AE_TAG_NAMES: readonly string[] = bundle.tagNames;
