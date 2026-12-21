// Pakistan chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_pk/data/template/account.account-pk.csv (199 rows: 46 group
//     accounts, 151 chart accounts and the 2 generic journal default accounts
//     `account_journal_payment_debit_account_id`/`...credit...`)
//   addons/l10n_pk/data/template/account.depreciation.model-pk.csv (5 models)
//   addons/l10n_pk/data/template/account.tax.group-pk.csv (4 groups)
//   addons/l10n_pk/data/template/account.tax-pk.csv (13 taxes: 9 sale, 4
//     purchase, 2 withholding and 1 further tax; 52 repartition lines, 26 of
//     them tax lines carrying an account)
// l10n_pk ships no account.report/tax report XML at this pin.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface PkTranslatedText {
  readonly en_US?: string;
}

export interface PkAccountBundleRow {
  readonly xmlid: string;
  readonly name: PkTranslatedText;
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
  readonly description: PkTranslatedText | null;
}

export interface PkDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: number | null;
}

export interface PkTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: PkTranslatedText;
  readonly countryCode: string;
}

export interface PkRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface PkTaxBundleRow {
  readonly xmlid: string;
  readonly name: PkTranslatedText;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly amount: string | null;
  readonly amountType: string;
  readonly formula: string | null;
  readonly description: PkTranslatedText | null;
  readonly invoiceLabel: PkTranslatedText | null;
  readonly taxGroupXmlid: string | null;
  readonly isWithholdingTax: boolean;
  readonly isFurtherTax: boolean;
  readonly priceIncludeOverride: string | null;
  readonly isBaseAffected: boolean | null;
  readonly repartitionLines: readonly PkRepartitionBundleRow[];
}

export interface PkBundleCounts {
  readonly accountRows: number;
  readonly accountGroups: number;
  readonly chartAccounts: number;
  readonly journalDefaultAccounts: number;
  readonly depreciationModels: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly saleTaxes: number;
  readonly purchaseTaxes: number;
  readonly percentTaxes: number;
  readonly codeTaxes: number;
  readonly withholdingTaxes: number;
  readonly furtherTaxes: number;
  readonly priceIncludedTaxes: number;
  readonly scopedTaxes: number;
  readonly repartitionLines: number;
  readonly taxAccountLines: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: PkBundleCounts;
  accounts: readonly PkAccountBundleRow[];
  depreciationModels: readonly PkDepreciationModelBundleRow[];
  taxGroups: readonly PkTaxGroupBundleRow[];
  taxes: readonly PkTaxBundleRow[];
};

export const PK_PROVENANCE = bundle.provenance;
export const PK_COUNTS = bundle.counts;
/** Every account row of the PK template, groups included, in CSV order. */
export const PK_ACCOUNTS: readonly PkAccountBundleRow[] = bundle.accounts;
export const PK_DEPRECIATION_MODELS: readonly PkDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const PK_TAX_GROUPS: readonly PkTaxGroupBundleRow[] = bundle.taxGroups;
export const PK_TAXES: readonly PkTaxBundleRow[] = bundle.taxes;
