// Hong Kong chart bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_hk/data/template/account.account-hk.csv (217 accounts:
//     58 parent accounts, 177 active, 14 with a depreciation model)
//   addons/l10n_hk/data/account.account.tag.csv (3 tags, all base.hk)
//   addons/l10n_hk/data/template/account.depreciation.model-hk.csv
//     (7 models: no_depreciation plus linear over 3/4/5/10/25/50 years)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated Odoo text value: en_US plus the Traditional Chinese column. */
export interface HkTranslatedText {
  readonly en_US?: string;
  readonly zh_HK?: string;
}

export interface HkAccountBundleRow {
  readonly xmlid: string;
  /** Six-digit code (template `code_digits` is '6'). */
  readonly code: string;
  readonly name: HkTranslatedText;
  readonly description: HkTranslatedText | null;
  /** Account/product tag xmlids, mixed `account.` and `l10n_hk.` names. */
  readonly tagXmlids: readonly string[];
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
}

export interface HkTagBundleRow {
  readonly xmlid: string;
  readonly name: HkTranslatedText;
  /** Odoo `applicability`: 'accounts' for every HK tag. */
  readonly applicability: string;
  readonly countryCode: string;
}

export interface HkDepreciationModelBundleRow {
  readonly xmlid: string;
  /** Odoo asset method selection: 'no_depreciation' or 'linear'. */
  readonly method: string;
  readonly methodNumber: number | null;
  /** Months per posting period (12 for every HK model). */
  readonly methodPeriod: number | null;
  readonly methodProgressFactor: string | null;
}

export interface HkBundleCounts {
  readonly accounts: number;
  readonly parentAccounts: number;
  readonly activeAccounts: number;
  readonly accountsWithDepreciationModel: number;
  readonly tags: number;
  readonly depreciationModels: number;
}

export interface HkBundleProvenance {
  readonly source: string;
  readonly commit: string;
  readonly files: readonly string[];
}

interface HkRawBundle {
  readonly provenance: HkBundleProvenance;
  readonly counts: HkBundleCounts;
  readonly accounts: readonly HkAccountBundleRow[];
  readonly tags: readonly HkTagBundleRow[];
  readonly depreciationModels: readonly HkDepreciationModelBundleRow[];
}

const bundle = rawBundle as unknown as HkRawBundle;

export const HK_PROVENANCE: HkBundleProvenance = bundle.provenance;
export const HK_COUNTS: HkBundleCounts = bundle.counts;
export const HK_ACCOUNTS: readonly HkAccountBundleRow[] = bundle.accounts;
export const HK_TAGS: readonly HkTagBundleRow[] = bundle.tags;
export const HK_DEPRECIATION_MODELS: readonly HkDepreciationModelBundleRow[] =
  bundle.depreciationModels;
