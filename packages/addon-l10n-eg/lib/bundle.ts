// Egypt chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_eg/data/template/account.account-eg.csv (235 accounts)
//   addons/l10n_eg/data/template/account.tax.group-eg.csv (7 groups)
//   addons/l10n_eg/data/template/account.fiscal.position-eg.csv (2 positions)
//   addons/l10n_eg/data/template/account.depreciation.model-eg.csv (5 models)
//   addons/l10n_eg/data/template/account.tax-eg.csv (15 taxes, 66 repartition
//     lines counting the inline first line of each tax row plus the
//     continuation rows, 24 tax tag names)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface EgTranslatedText {
  readonly en_US?: string;
  readonly ar_001?: string;
}

export interface EgAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly name: EgTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean;
  readonly nonTrade: boolean;
  readonly description: EgTranslatedText | null;
  readonly depreciationModelXmlid: string | null;
  readonly active: boolean;
}

export interface EgTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: EgTranslatedText;
  readonly countryCode: string;
  /** Subtotal label printed before this group, when the CSV sets one. */
  readonly precedingSubtotal: string | null;
}

export interface EgFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: EgTranslatedText;
  /** Odoo Integer default 0 when the CSV has no sequence. */
  readonly sequence: number;
  readonly autoApply: boolean;
  readonly countryCode: string | null;
}

export interface EgDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  readonly methodProgressFactor: string | null;
}

export interface EgRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Odoo default 100 when the CSV leaves the column empty. */
  readonly factorPercent: string;
  /** Null means Odoo's field default (True) was not overridden by the CSV. */
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface EgTaxBundleRow {
  readonly xmlid: string;
  readonly name: EgTranslatedText;
  readonly description: EgTranslatedText | null;
  readonly invoiceLabel: EgTranslatedText | null;
  /** The CSV's active column resolved with Odoo's default True. */
  readonly active: boolean;
  readonly typeTaxUse: string;
  readonly amount: string | null;
  /** Odoo default 'percent' when the CSV has no amount_type column. */
  readonly amountType: string;
  readonly priceIncludeOverride: string | null;
  readonly taxExigibility: string | null;
  readonly isWithholdingTax: boolean;
  readonly cashBasisTransitionAccountXmlid: string | null;
  /** account.tax.l10n_eg_eta_code (account_tax.py:8-67), when the CSV sets it. */
  readonly etaCode: string | null;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly repartitionLines: readonly EgRepartitionBundleRow[];
}

export interface EgBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly depreciationModels: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly divisionTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly inactiveTaxes: number;
  readonly withholdingTaxes: number;
}

const bundle = rawBundle as unknown as {
  readonly provenance: {
    readonly addon: string;
    readonly odoo: string;
    readonly odooCommit: string;
    readonly sources: readonly string[];
  };
  readonly counts: EgBundleCounts;
  readonly tagNames: readonly string[];
  readonly accounts: readonly EgAccountBundleRow[];
  readonly taxGroups: readonly EgTaxGroupBundleRow[];
  readonly fiscalPositions: readonly EgFiscalPositionBundleRow[];
  readonly depreciationModels: readonly EgDepreciationModelBundleRow[];
  readonly taxes: readonly EgTaxBundleRow[];
};

export const EG_PROVENANCE = bundle.provenance;
export const EG_COUNTS: EgBundleCounts = bundle.counts;
/** Tax tag names declared by the tax repartition lines (first-seen order). */
export const EG_TAG_NAMES: readonly string[] = bundle.tagNames;
export const EG_ACCOUNTS: readonly EgAccountBundleRow[] = bundle.accounts;
export const EG_TAX_GROUPS: readonly EgTaxGroupBundleRow[] = bundle.taxGroups;
export const EG_FISCAL_POSITIONS: readonly EgFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const EG_DEPRECIATION_MODELS: readonly EgDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const EG_TAXES: readonly EgTaxBundleRow[] = bundle.taxes;
