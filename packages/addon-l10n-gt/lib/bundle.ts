// Guatemala chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_gt/data/template/account.account-gt.csv (89 accounts: no
//     parent_id, active, non_trade or tag_ids column; 47 tax_ids links and 8
//     depreciation_model_id links)
//   addons/l10n_gt/data/template/account.depreciation.model-gt.csv (5 models)
//   addons/l10n_gt/data/template/account.tax-gt.csv (4 percent taxes, 16
//     repartition lines: 4 per tax; no tag_ids, children_tax_ids,
//     original_tax_ids, fiscal_position_ids or sequence column)
//   addons/l10n_gt/data/template/account.tax.group-gt.csv (3 groups)
// l10n_gt has no tax report XML. Data lives in bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
// Regenerate only by re-running the one-off generator against the pinned
// commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A field translated by an Odoo `@<lang>` CSV column. */
export interface GtTranslatedText {
  readonly en_US?: string;
  readonly es?: string;
}

/** One row of account.account-gt.csv. */
export interface GtAccountBundleRow {
  readonly xmlid: string;
  readonly name: GtTranslatedText;
  /** The source code, e.g. '1.1.02.01' (code_digits is '9'). */
  readonly code: string;
  /** Empty descriptions are null, like an empty CSV value. */
  readonly description: GtTranslatedText | null;
  readonly accountType: string;
  /** account.tax xmlids of the tax_ids column. */
  readonly taxXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly depreciationModelXmlid: string | null;
}

/** One row of account.depreciation.model-gt.csv. */
export interface GtDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

/** One row of account.tax.group-gt.csv. */
export interface GtTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: GtTranslatedText;
  readonly countryCode: string;
}

/** One repartition line of an account.tax row. */
export interface GtRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo Integer default 100 when the CSV has no factor_percent column. */
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One tax of account.tax-gt.csv with its repartition lines. */
export interface GtTaxBundleRow {
  readonly xmlid: string;
  readonly name: GtTranslatedText;
  readonly description: GtTranslatedText | null;
  readonly invoiceLabel: GtTranslatedText | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** price_include_override ('tax_included' on the two 12% taxes) or null. */
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly GtRepartitionBundleRow[];
}

/** Audited record counts of the bundle (asserted by the generator). */
export interface GtBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly depreciationModels: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
  readonly accountTaxLinks: number;
  readonly accountDepreciationLinks: number;
}

const bundle = rawBundle as {
  provenance: {
    module: string;
    template: string;
    odooCommit: string;
    sources: readonly string[];
    reportXml: string | null;
  };
  counts: GtBundleCounts;
  accounts: readonly GtAccountBundleRow[];
  depreciationModels: readonly GtDepreciationModelBundleRow[];
  taxGroups: readonly GtTaxGroupBundleRow[];
  taxes: readonly GtTaxBundleRow[];
};

/** Where the bundle came from (module, template, pinned commit, sources). */
export const GT_PROVENANCE = bundle.provenance;
/** Audited counts; tests pin them against the source. */
export const GT_COUNTS = bundle.counts;
export const GT_ACCOUNTS: readonly GtAccountBundleRow[] = bundle.accounts;
export const GT_DEPRECIATION_MODELS: readonly GtDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const GT_TAX_GROUPS: readonly GtTaxGroupBundleRow[] = bundle.taxGroups;
export const GT_TAXES: readonly GtTaxBundleRow[] = bundle.taxes;
