// Sri Lanka chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_lk/data/template/account.account-lk.csv (145 accounts)
//   addons/l10n_lk/data/template/account.tax-lk.csv
//     (57 percent taxes; 236 repartition lines counting the inline first line
//     on each tax row plus continuation rows; 149 tag references)
//   addons/l10n_lk/data/template/account.tax.group-lk.csv (5 groups)
//   addons/l10n_lk/data/template/account.fiscal.position-lk.csv (2 positions)
//   addons/l10n_lk/data/template/account.depreciation.model-lk.csv (9 models)
//   addons/l10n_lk/data/account.account.tag.csv (3 account tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface LkTranslatedText {
  readonly en_US?: string;
}

export interface LkAccountBundleRow {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: LkTranslatedText;
  /** Account/product tag xmlids (not tax tags); the tag rows are in LK_ACCOUNT_TAGS. */
  readonly tagXmlids: readonly string[];
  readonly accountType: string;
  readonly description: string | null;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
}

export interface LkTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: LkTranslatedText;
  readonly countryCode: string;
}

export interface LkFiscalPositionBundleRow {
  readonly xmlid: string;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly name: LkTranslatedText;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
}

export interface LkRepartitionBundleRow {
  readonly factorPercent: string;
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
  readonly useInTaxClosing: boolean | null;
}

export interface LkTaxBundleRow {
  readonly xmlid: string;
  readonly name: LkTranslatedText;
  /** Null: the CSV is empty, so Odoo's Integer default (1) applies. */
  readonly sequence: number | null;
  readonly description: LkTranslatedText | null;
  readonly invoiceLabel: LkTranslatedText | null;
  /** Exact CSV decimal text; null when the field is empty. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly taxGroupXmlid: string | null;
  readonly isWithholdingTax: boolean | null;
  readonly active: boolean | null;
  readonly countryCode: string | null;
  readonly taxExigibility: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly LkRepartitionBundleRow[];
}

export interface LkDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface LkAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: LkTranslatedText;
  readonly applicability: string;
  readonly countryCode: string | null;
}

export interface LkBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly depreciationModels: number;
  readonly accountTags: number;
}

const bundle = rawBundle as {
  provenance: Record<string, unknown>;
  counts: LkBundleCounts;
  accounts: readonly LkAccountBundleRow[];
  taxGroups: readonly LkTaxGroupBundleRow[];
  fiscalPositions: readonly LkFiscalPositionBundleRow[];
  taxes: readonly LkTaxBundleRow[];
  depreciationModels: readonly LkDepreciationModelBundleRow[];
  accountTags: readonly LkAccountTagBundleRow[];
};

export const LK_PROVENANCE = bundle.provenance;
export const LK_COUNTS = bundle.counts;
export const LK_ACCOUNTS: readonly LkAccountBundleRow[] = bundle.accounts;
export const LK_TAX_GROUPS: readonly LkTaxGroupBundleRow[] = bundle.taxGroups;
export const LK_FISCAL_POSITIONS: readonly LkFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const LK_TAXES: readonly LkTaxBundleRow[] = bundle.taxes;
export const LK_DEPRECIATION_MODELS: readonly LkDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const LK_ACCOUNT_TAGS: readonly LkAccountTagBundleRow[] = bundle.accountTags;
