// Mexico chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_mx/data/template/account.account-mx.csv (324 accounts)
//   addons/l10n_mx/data/account.account.tag.csv (2 account tags)
//   addons/l10n_mx/data/template/account.tax.group-mx.csv (14 tax groups)
//   addons/l10n_mx/data/template/account.fiscal.position-mx.csv (5 positions)
//   addons/l10n_mx/data/template/account.tax-mx.csv
//     (33 taxes; 138 repartition lines, one CSV row each; 45 repartition tag
//     names; 15 fiscal-position links; 7 original-tax alternatives)
//   addons/l10n_mx/data/template/account.asset-mx.csv (9 assets)
//   addons/l10n_mx/data/template/account.depreciation.model-mx.csv (5 models)
//   addons/l10n_mx/data/l10n_mx_uom.xml (3 service units of measure)
// Data lives in chart-bundle.json (generated deployment data, not linted
// source); this file is its typed surface. Regenerate only by re-running the
// one-off generator against the pinned commit and re-verifying every count.
import rawBundle from './chart-bundle.json';

/**
 * Odoo translated text: en_US is the msgid; es is the `@es` column of the
 * template CSVs and es_419 the `@es_419` column of the report and tag data.
 */
export interface MxTranslatedText {
  readonly en_US?: string;
  readonly es?: string;
  readonly es_419?: string;
}

export interface MxAccountTagBundleRow {
  /** Local xmlid inside l10n_mx (Odoo resolves it as l10n_mx.<xmlid>). */
  readonly xmlid: string;
  readonly name: MxTranslatedText;
  readonly applicability: string;
  readonly countryCode: string | null;
  readonly color: number | null;
}

export interface MxAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly active: boolean | null;
  readonly name: MxTranslatedText;
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly description: MxTranslatedText;
  readonly depreciationModelXmlid: string | null;
  readonly tagXmlids: readonly string[];
}

export interface MxTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MxTranslatedText;
  readonly countryCode: string | null;
}

export interface MxFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MxTranslatedText;
  readonly countryCode: string | null;
}

export interface MxRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV factor text; empty CSV cells take Odoo's 100 default. */
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  /** account.account.tag names, TAX_TAG_DELIMITER '||' separated. */
  readonly tagNames: readonly string[];
}

export interface MxTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: MxTranslatedText;
  readonly description: MxTranslatedText;
  readonly invoiceLabel: MxTranslatedText;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly taxExigibility: string | null;
  readonly cashBasisTransitionAccountXmlid: string | null;
  readonly includeBaseAmount: boolean | null;
  readonly l10nMxTaxType: string | null;
  readonly l10nMxFactorType: string | null;
  readonly active: boolean | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxIds: readonly string[];
  readonly repartitionLines: readonly MxRepartitionBundleRow[];
}

export interface MxAssetBundleRow {
  readonly xmlid: string;
  readonly name: MxTranslatedText;
  readonly accountDepreciationXmlid: string | null;
  readonly accountDepreciationExpenseXmlid: string | null;
  readonly methodPeriod: number | null;
  readonly methodNumber: number | null;
}

export interface MxDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number | null;
  readonly methodPeriod: number | null;
}

export interface MxUomBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly relativeFactor: number | null;
}

export interface MxBundleCounts {
  readonly accountRows: number;
  readonly accountTags: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly taxAlternatives: number;
  readonly assets: number;
  readonly depreciationModels: number;
  readonly uoms: number;
}

export interface MxBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface MxRawBundle {
  readonly provenance: MxBundleProvenance;
  readonly counts: MxBundleCounts;
  readonly accountTags: readonly MxAccountTagBundleRow[];
  readonly accounts: readonly MxAccountBundleRow[];
  readonly taxGroups: readonly MxTaxGroupBundleRow[];
  readonly fiscalPositions: readonly MxFiscalPositionBundleRow[];
  readonly taxes: readonly MxTaxBundleRow[];
  readonly assets: readonly MxAssetBundleRow[];
  readonly depreciationModels: readonly MxDepreciationModelBundleRow[];
  readonly uoms: readonly MxUomBundleRow[];
}

const bundle = rawBundle as unknown as MxRawBundle;

export const MX_PROVENANCE: MxBundleProvenance = bundle.provenance;
export const MX_COUNTS: MxBundleCounts = bundle.counts;
export const MX_ACCOUNT_TAGS: readonly MxAccountTagBundleRow[] = bundle.accountTags;
export const MX_ACCOUNTS: readonly MxAccountBundleRow[] = bundle.accounts;
export const MX_TAX_GROUPS: readonly MxTaxGroupBundleRow[] = bundle.taxGroups;
export const MX_FISCAL_POSITIONS: readonly MxFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const MX_TAXES: readonly MxTaxBundleRow[] = bundle.taxes;
export const MX_ASSETS: readonly MxAssetBundleRow[] = bundle.assets;
export const MX_DEPRECIATION_MODELS: readonly MxDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const MX_UOMS: readonly MxUomBundleRow[] = bundle.uoms;
