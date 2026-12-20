// Indonesian chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) l10n_id sources:
//   addons/l10n_id/data/template/account.account-id.csv (200 accounts)
//   addons/l10n_id/data/template/account.tax.group-id.csv (7 tax groups)
//   addons/l10n_id/data/template/account.tax-id.csv
//     (21 taxes: 18 percent leaves + 3 groups; 72 repartition lines,
//     4 per percent tax, none on group taxes)
//   addons/l10n_id/data/template/account.fiscal.position-id.csv (3 positions)
//   addons/l10n_id/data/template/account.depreciation.model-id.csv (6 models)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate with generate/bundle.ts against a
// pinned odoo-old checkout and re-verify every count.
import rawBundle from './bundle.json';

/** Translated text; the l10n_id CSVs use the generic `id` language key, not `id_ID`. */
export interface IdTranslatedText {
  readonly en_US?: string;
  readonly id?: string;
}

export interface IdAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: IdTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly depreciationModelXmlid: string | null;
  readonly taxXmlids: readonly string[];
  readonly description: IdTranslatedText | null;
}

export interface IdTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: IdTranslatedText;
  /** Odoo country_id xmlid; every l10n_id group points at `base.id`. */
  readonly countryXmlid: string | null;
}

export interface IdFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: IdTranslatedText;
  readonly autoApply: boolean;
  readonly countryXmlid: string | null;
}

export interface IdDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface IdRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface IdTaxBundleRow {
  readonly xmlid: string;
  readonly active: boolean;
  readonly description: IdTranslatedText | null;
  readonly isBaseAffected: boolean;
  readonly invoiceLabel: IdTranslatedText | null;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly name: IdTranslatedText;
  readonly amountType: string;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly childrenTaxXmlids: readonly string[];
  readonly repartitionLines: readonly IdRepartitionBundleRow[];
}

export interface IdBundleCounts {
  readonly accounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly depreciationModels: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly repartitionTaxAccountLinks: number;
  readonly accountTaxLinks: number;
  readonly accountDepreciationLinks: number;
  readonly fiscalPositionLinks: number;
  readonly childrenTaxLinks: number;
  readonly originalTaxLinks: number;
}

interface IdRawBundle {
  readonly counts: IdBundleCounts;
  readonly accounts: readonly IdAccountBundleRow[];
  readonly taxGroups: readonly IdTaxGroupBundleRow[];
  readonly fiscalPositions: readonly IdFiscalPositionBundleRow[];
  readonly depreciationModels: readonly IdDepreciationModelBundleRow[];
  readonly taxes: readonly IdTaxBundleRow[];
}

const bundle = rawBundle as unknown as IdRawBundle;

export const ID_BUNDLE_COUNTS: IdBundleCounts = bundle.counts;
export const ID_ACCOUNTS: readonly IdAccountBundleRow[] = bundle.accounts;
export const ID_TAX_GROUPS: readonly IdTaxGroupBundleRow[] = bundle.taxGroups;
export const ID_FISCAL_POSITIONS: readonly IdFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const ID_DEPRECIATION_MODELS: readonly IdDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const ID_TAXES: readonly IdTaxBundleRow[] = bundle.taxes;

/** Account rows by xmlid (bundle order preserved by Map insertion). */
export const ID_ACCOUNT_BY_XMLID: ReadonlyMap<string, IdAccountBundleRow> = new Map(
  ID_ACCOUNTS.map((row) => [row.xmlid, row]),
);
export const ID_TAX_BY_XMLID: ReadonlyMap<string, IdTaxBundleRow> = new Map(
  ID_TAXES.map((row) => [row.xmlid, row]),
);
export const ID_TAX_GROUP_BY_XMLID: ReadonlyMap<string, IdTaxGroupBundleRow> = new Map(
  ID_TAX_GROUPS.map((row) => [row.xmlid, row]),
);
