// Colombia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_co/data/template/account.account-co.csv (801 accounts)
//   addons/l10n_co/data/template/account.tax.group-co.csv (45 tax groups)
//   addons/l10n_co/data/template/account.tax-co.csv
//     (71 taxes: 65 percent leaves + 6 groups; 262 repartition lines counting
//     the inline first line on each leaf tax row plus continuation rows)
//   addons/l10n_co/data/template/account.depreciation.model-co.csv (5 models)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate with generate/bundle.ts against
// the pinned commit and re-verify every count.
import rawBundle from './bundle.json';

/**
 * A translated text of the template CSVs. `en_US` is the source column,
 * `es` the `@es` column (the addon's i18n catalog is es_419; the CSV says
 * `@es`, kept verbatim). Missing keys mean the source column was empty.
 */
export interface CoTranslatedText {
  readonly en_US?: string;
  readonly es?: string;
}

/** One account.account row of account.account-co.csv. */
export interface CoAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  /** null: the CSV leaves the column empty, so Odoo's default applies. */
  readonly active: boolean | null;
  /** code_digits is '0': the code is stored exactly as the CSV gives it. */
  readonly code: string;
  readonly name: CoTranslatedText;
  readonly description: CoTranslatedText | null;
  readonly reconcile: boolean | null;
  readonly accountType: string;
  readonly taxXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
}

/** One account.tax.group row of account.tax.group-co.csv. */
export interface CoTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CoTranslatedText;
  /** Country of the group's `country_id`, e.g. base.co -> 'CO'. */
  readonly countryCode: string;
}

/** One repartition line of a tax row. */
export interface CoRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
  /** Exact CSV decimal text; null means Odoo's default applies. */
  readonly factorPercent: string | null;
}

/** One account.tax row of account.tax-co.csv. */
export interface CoTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CoTranslatedText;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly description: CoTranslatedText | null;
  readonly invoiceLabel: CoTranslatedText | null;
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CoRepartitionBundleRow[];
}

/** One account.depreciation.model row of account.depreciation.model-co.csv. */
export interface CoDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

/** Row counts of the bundle, asserted by generate/bundle.ts. */
export interface CoBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly depreciationModels: number;
  readonly accountTaxLinks: number;
  readonly taxChildrenLinks: number;
  readonly repartitionAccountLinks: number;
}

/** Where the bundle came from. */
export interface CoBundleProvenance {
  readonly module: 'l10n_co';
  readonly template: 'co';
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface CoRawBundle {
  readonly provenance: CoBundleProvenance;
  readonly counts: CoBundleCounts;
  readonly accounts: readonly CoAccountBundleRow[];
  readonly taxGroups: readonly CoTaxGroupBundleRow[];
  readonly taxes: readonly CoTaxBundleRow[];
  readonly depreciationModels: readonly CoDepreciationModelBundleRow[];
}

const bundle = rawBundle as unknown as CoRawBundle;

export const CO_PROVENANCE: CoBundleProvenance = bundle.provenance;
export const CO_COUNTS: CoBundleCounts = bundle.counts;
export const CO_ACCOUNTS: readonly CoAccountBundleRow[] = bundle.accounts;
export const CO_TAX_GROUPS: readonly CoTaxGroupBundleRow[] = bundle.taxGroups;
export const CO_TAXES: readonly CoTaxBundleRow[] = bundle.taxes;
export const CO_DEPRECIATION_MODELS: readonly CoDepreciationModelBundleRow[] =
  bundle.depreciationModels;
