// Canada chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_ca/data/template/account.account-ca_2023.csv (149 accounts,
//     no code column: template_ca.py sets code_digits '0')
//   addons/l10n_ca/data/template/account.tax.group-ca_2023.csv (8 groups)
//   addons/l10n_ca/data/template/account.fiscal.position-ca_2023.csv
//     (14 positions: 13 provinces/territories + International)
//   addons/l10n_ca/data/template/account.tax-ca_2023.csv (32 taxes: 23 percent
//     and 9 group taxes, 92 repartition lines)
//   addons/l10n_ca/data/template/account.depreciation.model-ca_2023.csv (5)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated text: the English msgid and, when the source has one, the `@fr` value. */
export interface CaTranslatedText {
  readonly en_US?: string;
  readonly fr?: string;
}

export interface CaAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly active: boolean;
  readonly name: CaTranslatedText;
  readonly accountType: string;
  readonly description: CaTranslatedText | null;
  readonly reconcile: boolean;
  readonly nonTrade: boolean;
  readonly depreciationModelXmlid: string | null;
  readonly assetDepreciationAccountXmlid: string | null;
  readonly assetExpenseAccountXmlid: string | null;
}

export interface CaTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: CaTranslatedText;
  readonly countryCode: string;
}

export interface CaFiscalPositionAccountMapping {
  readonly sourceXmlid: string;
  readonly destinationXmlid: string;
}

export interface CaFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: CaTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
  readonly stateXmlids: readonly string[];
  readonly sequence: number;
  /** `account_ids` pairs; the CA template CSV leaves both columns empty. */
  readonly accountMappings: readonly CaFiscalPositionAccountMapping[];
}

export interface CaRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface CaTaxBundleRow {
  readonly xmlid: string;
  readonly name: CaTranslatedText;
  readonly invoiceLabel: CaTranslatedText | null;
  readonly description: CaTranslatedText | null;
  readonly typeTaxUse: string;
  /** Decimal kept as the CSV string (e.g. `9.975`). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly sequence: number;
  readonly includeBaseAmount: boolean;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly CaRepartitionBundleRow[];
}

export interface CaDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: string;
  readonly methodPeriod: string;
  readonly methodProgressFactor: string;
}

export interface CaBundleCounts {
  readonly accounts: number;
  readonly activeAccounts: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly taxTagReferences: number;
  readonly fiscalPositionLinks: number;
  readonly childrenLinks: number;
  readonly originalTaxLinks: number;
  readonly depreciationModels: number;
}

export interface CaBundleProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

const bundle = rawBundle as {
  provenance: CaBundleProvenance;
  counts: CaBundleCounts;
  accounts: readonly CaAccountBundleRow[];
  taxGroups: readonly CaTaxGroupBundleRow[];
  fiscalPositions: readonly CaFiscalPositionBundleRow[];
  taxes: readonly CaTaxBundleRow[];
  depreciationModels: readonly CaDepreciationModelBundleRow[];
};

export const CA_PROVENANCE: CaBundleProvenance = bundle.provenance;
export const CA_COUNTS: CaBundleCounts = bundle.counts;
export const CA_ACCOUNTS: readonly CaAccountBundleRow[] = bundle.accounts;
export const CA_TAX_GROUPS: readonly CaTaxGroupBundleRow[] = bundle.taxGroups;
export const CA_FISCAL_POSITIONS: readonly CaFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const CA_TAXES: readonly CaTaxBundleRow[] = bundle.taxes;
export const CA_DEPRECIATION_MODELS: readonly CaDepreciationModelBundleRow[] =
  bundle.depreciationModels;
