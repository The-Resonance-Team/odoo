// Ecuador chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_ec/data/template/account.account-ec.csv (614 accounts)
//   addons/l10n_ec/data/template/account.tax-ec.csv
//     (182 taxes: 180 percent leaves, 728 repartition rows counting the inline
//     first line on each tax row plus continuation rows)
//   addons/l10n_ec/data/template/account.tax.group-ec.csv (17 groups)
//   addons/l10n_ec/data/template/account.fiscal.position-ec.csv (2 positions)
//   addons/l10n_ec/data/template/account.depreciation.model-ec.csv (7 models)
//   addons/l10n_ec/data/l10n_latam.document.type.csv (37 document types)
//   addons/l10n_ec/data/l10n_ec.sri.payment.csv (8 SRI payment methods)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated label: en_US source plus any locale the CSV provides. */
export interface EcTranslatedText {
  readonly en_US?: string;
  readonly es?: string;
  readonly es_419?: string;
}

export interface EcAccountBundleRow {
  readonly xmlid: string;
  readonly name: EcTranslatedText;
  readonly description: EcTranslatedText;
  readonly code: string | null;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly taxXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
}

export interface EcRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface EcTaxBundleRow {
  readonly xmlid: string;
  readonly name: EcTranslatedText;
  readonly description: EcTranslatedText;
  readonly invoiceLabel: EcTranslatedText;
  /** Exact CSV decimal text; null for taxes without an amount column value. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly sequence: number | null;
  readonly taxGroupXmlid: string | null;
  readonly codeBase: string | null;
  readonly codeApplied: string | null;
  readonly codeAts: string | null;
  readonly priceIncludeOverride: string | null;
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly active: boolean;
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly EcRepartitionBundleRow[];
}

export interface EcTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: EcTranslatedText;
  /** l10n_ec_type selection value (account_tax_group.py:8-26), null when unset. */
  readonly type: string | null;
  readonly sequence: number | null;
  readonly countryCode: string | null;
}

export interface EcFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: EcTranslatedText;
  readonly autoApply: boolean | null;
  readonly vatRequired: boolean | null;
  readonly countryCode: string | null;
}

export interface EcDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number | null;
  readonly methodPeriod: number | null;
  readonly methodProgressFactor: string | null;
}

export interface EcDocumentTypeBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly code: string;
  readonly name: EcTranslatedText;
  readonly reportName: EcTranslatedText;
  readonly internalType: string;
  readonly docCodePrefix: string;
  readonly countryCode: string | null;
  readonly active: boolean;
  readonly checkFormat: boolean;
}

export interface EcSriPaymentBundleRow {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly code: string;
  readonly name: string;
  readonly active: boolean;
}

export interface EcBundleCounts {
  readonly accounts: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly depreciationModels: number;
  readonly documentTypes: number;
  readonly sriPayments: number;
  readonly taxTagNames: number;
  readonly accountTaxLinks: number;
  readonly taxFiscalPositionLinks: number;
}

interface EcRawBundle {
  readonly provenance: {
    readonly module: string;
    readonly odooCommit: string;
    readonly sources: readonly string[];
  };
  readonly counts: EcBundleCounts;
  readonly accounts: readonly EcAccountBundleRow[];
  readonly taxes: readonly EcTaxBundleRow[];
  readonly taxGroups: readonly EcTaxGroupBundleRow[];
  readonly fiscalPositions: readonly EcFiscalPositionBundleRow[];
  readonly depreciationModels: readonly EcDepreciationModelBundleRow[];
  readonly documentTypes: readonly EcDocumentTypeBundleRow[];
  readonly sriPayments: readonly EcSriPaymentBundleRow[];
}

const bundle = rawBundle as unknown as EcRawBundle;

export const EC_BUNDLE_COUNTS: EcBundleCounts = bundle.counts;
export const EC_PROVENANCE = bundle.provenance;
export const EC_ACCOUNTS: readonly EcAccountBundleRow[] = bundle.accounts;
export const EC_TAXES: readonly EcTaxBundleRow[] = bundle.taxes;
export const EC_TAX_GROUPS: readonly EcTaxGroupBundleRow[] = bundle.taxGroups;
export const EC_FISCAL_POSITIONS: readonly EcFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const EC_DEPRECIATION_MODELS: readonly EcDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const EC_DOCUMENT_TYPES: readonly EcDocumentTypeBundleRow[] = bundle.documentTypes;
export const EC_SRI_PAYMENTS: readonly EcSriPaymentBundleRow[] = bundle.sriPayments;

/** Every distinct tax-tag name the tax template attaches, sorted. */
export const EC_TAX_TAG_NAMES: readonly string[] = [
  ...new Set(EC_TAXES.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))),
].sort();

/** Tax-group types the account.tax.group selection defines (account_tax_group.py:8-26). */
export const EC_TAX_GROUP_TYPE_VALUES: readonly string[] = [
  ...new Set(EC_TAX_GROUPS.map((g) => g.type).filter((t): t is string => t !== null)),
].sort();
