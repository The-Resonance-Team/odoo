// Slovak chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20 @67611077d3ee) by
// generate/bundle.ts:
//   addons/l10n_sk/data/template/account.account-sk.csv (391 accounts)
//   addons/l10n_sk/data/template/account.tax.group-sk.csv (4 groups)
//   addons/l10n_sk/data/template/account.tax-sk.csv (47 taxes, 194 repartition
//     lines counting the inline first line on each tax row plus continuation rows)
//   addons/l10n_sk/data/template/account.fiscal.position-sk.csv (5 positions)
//   addons/l10n_sk/data/template/account.depreciation.model-sk.csv (6 models)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/**
 * A translated field. `en_US` is the source value; `sk` is the value of a
 * `@sk` column, the generic-language fallback Odoo reads in addition to the
 * active `sk_SK` code (chart_template.py:1536).
 */
export interface SkTranslatedText {
  readonly en_US?: string;
  readonly sk?: string;
}

export interface SkAccountBundleRow {
  readonly xmlid: string;
  readonly name: SkTranslatedText;
  /** Six-digit Slovak chart code (template code_digits is '6'). */
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly depreciationModelXmlid: string | null;
  /** Taxes suggested on the account (account.tax_ids). */
  readonly taxXmlids: readonly string[];
  readonly description: SkTranslatedText;
}

export interface SkTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: SkTranslatedText;
  readonly countryCode: string;
}

export interface SkFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: SkTranslatedText;
  readonly autoApply: boolean | null;
  readonly vatRequired: boolean | null;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

export interface SkRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
  /** Source text of the percentage, e.g. '100.0' or '-100.0'. */
  readonly factorPercent: string;
  /** account.account.tag names, e.g. '03', '24_PR', '14_G'. */
  readonly tagNames: readonly string[];
}

export interface SkTaxBundleRow {
  readonly xmlid: string;
  readonly name: SkTranslatedText;
  readonly description: SkTranslatedText;
  readonly invoiceLabel: SkTranslatedText;
  /** Source decimal text, e.g. '23.0'. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly sequence: number;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: SkTranslatedText;
  readonly taxScope: string | null;
  readonly repartitionLines: readonly SkRepartitionBundleRow[];
}

export interface SkDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface SkBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly accountTaxLinks: number;
  readonly depreciationModels: number;
}

export interface SkBundleProvenance {
  readonly source: string;
  readonly commit: string;
  readonly module: string;
  readonly files: readonly string[];
}

const bundle = rawBundle as {
  provenance: SkBundleProvenance;
  counts: SkBundleCounts;
  accounts: readonly SkAccountBundleRow[];
  taxGroups: readonly SkTaxGroupBundleRow[];
  fiscalPositions: readonly SkFiscalPositionBundleRow[];
  taxes: readonly SkTaxBundleRow[];
  depreciationModels: readonly SkDepreciationModelBundleRow[];
};

export const SK_PROVENANCE: SkBundleProvenance = bundle.provenance;
export const SK_COUNTS: SkBundleCounts = bundle.counts;
export const SK_ACCOUNTS: readonly SkAccountBundleRow[] = bundle.accounts;
export const SK_TAX_GROUPS: readonly SkTaxGroupBundleRow[] = bundle.taxGroups;
export const SK_FISCAL_POSITIONS: readonly SkFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const SK_TAXES: readonly SkTaxBundleRow[] = bundle.taxes;
export const SK_DEPRECIATION_MODELS: readonly SkDepreciationModelBundleRow[] =
  bundle.depreciationModels;
