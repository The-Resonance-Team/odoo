// Bangladesh chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by applying
// the account chart template CSV semantics (chart_template.py:1345-1405) to:
//   addons/l10n_bd/data/template/account.account-bd.csv (164 accounts: 31
//     inactive parent/group rows + 133 active rows; 52 rows carry account tags;
//     6 rows reference a depreciation model)
//   addons/l10n_bd/data/template/account.depreciation.model-bd.csv (4 models)
//   addons/l10n_bd/data/template/account.tax.group-bd.csv (3 groups)
//   addons/l10n_bd/data/template/account.tax-bd.csv (8 taxes with 4 repartition
//     lines each = 32; 2 of them withholding taxes)
//   addons/l10n_bd/data/account.account.tag.csv (3 account tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** An Odoo translatable text, en_US only (no l10n_bd translation is loaded). */
export interface BdTranslatedText {
  readonly en_US?: string;
}

/** One account.account template row (account.account-bd.csv). */
export interface BdAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  /** CSV active; null when empty (Odoo default true). */
  readonly active: boolean | null;
  readonly name: BdTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /** Account tag xmlids exactly as the CSV writes them (module-qualified). */
  readonly tagXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
}

/** One account.tax.group template row (account.tax.group-bd.csv). */
export interface BdTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: BdTranslatedText;
  /** ISO code derived from the CSV country_id ref (base.bd -> BD). */
  readonly countryCode: string;
}

/** One repartition line of a tax, from the continuation CSV rows. */
export interface BdRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
}

/** One account.tax template row with its merged repartition lines. */
export interface BdTaxBundleRow {
  readonly xmlid: string;
  readonly name: BdTranslatedText;
  readonly typeTaxUse: string;
  /** Exact CSV decimal text; null when empty (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly description: BdTranslatedText | null;
  readonly invoiceLabel: BdTranslatedText | null;
  readonly taxGroupXmlid: string | null;
  readonly isWithholdingTax: boolean | null;
  readonly repartitionLines: readonly BdRepartitionBundleRow[];
}

/** One account.depreciation.model template row. */
export interface BdDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

/** One account.account.tag data row, kept with its module-qualified xmlid. */
export interface BdAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: BdTranslatedText;
}

/** Row counts of the bundle, pinned by the bundle test. */
export interface BdBundleCounts {
  readonly accountRows: number;
  readonly groupAccountRows: number;
  readonly activeAccountRows: number;
  readonly taggedAccountRows: number;
  readonly accountsWithDepreciationModel: number;
  readonly taxGroupRows: number;
  readonly taxRows: number;
  readonly withholdingTaxRows: number;
  readonly repartitionRows: number;
  readonly depreciationModelRows: number;
  readonly accountTagRows: number;
}

interface BdBundle {
  readonly provenance: {
    readonly module: string;
    readonly odooCommit: string;
    readonly sources: Readonly<Record<string, string>>;
  };
  readonly counts: BdBundleCounts;
  readonly accounts: readonly BdAccountBundleRow[];
  readonly taxGroups: readonly BdTaxGroupBundleRow[];
  readonly taxes: readonly BdTaxBundleRow[];
  readonly depreciationModels: readonly BdDepreciationModelBundleRow[];
  readonly accountTags: readonly BdAccountTagBundleRow[];
}

const bundle = rawBundle as BdBundle;

/** Which Odoo 20 module and commit the data was transcribed from, and where. */
export const BD_PROVENANCE = bundle.provenance;
export const BD_COUNTS = bundle.counts;
/** 164 account.account template rows, parents first as in the CSV. */
export const BD_ACCOUNTS: readonly BdAccountBundleRow[] = bundle.accounts;
/** 3 account.tax.group rows (VAT, TDS, VDS), all country BD. */
export const BD_TAX_GROUPS: readonly BdTaxGroupBundleRow[] = bundle.taxGroups;
/** 8 account.tax rows: 5 sale + 3 purchase, 2 of them withholding taxes. */
export const BD_TAXES: readonly BdTaxBundleRow[] = bundle.taxes;
/** 4 linear depreciation models (3, 5, 10 and 20 years). */
export const BD_DEPRECIATION_MODELS: readonly BdDepreciationModelBundleRow[] =
  bundle.depreciationModels;
/** 3 corporate-tax account tags (exempt income, COGS, expense). */
export const BD_ACCOUNT_TAGS: readonly BdAccountTagBundleRow[] = bundle.accountTags;
