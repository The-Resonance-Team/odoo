// Japan chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_jp/data/template/account.account-jp.csv (212 accounts)
//   addons/l10n_jp/data/template/account.depreciation.model-jp.csv (38 models)
//   addons/l10n_jp/data/template/account.fiscal.position-jp.csv (3 positions)
//   addons/l10n_jp/data/template/account.tax-jp.csv
//     (55 taxes; 270 repartition lines, every CSV data row is one line)
//   addons/l10n_jp/data/template/account.tax.group-jp.csv (5 groups)
//   addons/l10n_jp/data/account.account.tag.csv (4 account tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** The en_US msgid and its ja_JP translation, as shipped by the CSV columns. */
export interface JpTranslatedText {
  readonly en_US?: string;
  readonly ja_JP?: string;
}

export interface JpAccountBundleRow {
  readonly xmlid: string;
  /** 9-digit template code (code_digits '9'); null when the CSV has none. */
  readonly code: string | null;
  readonly name: JpTranslatedText;
  readonly description: JpTranslatedText | null;
  readonly accountType: string;
  readonly parentXmlid: string | null;
  /** Account/product tag xmlids (not tax tags). */
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly active: boolean | null;
  readonly nonTrade: boolean | null;
  readonly depreciationModelXmlid: string | null;
}

export interface JpAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: JpTranslatedText;
  readonly applicability: string;
  readonly countryCode: string | null;
}

export interface JpTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: JpTranslatedText;
  readonly countryCode: string;
  readonly sequence: number;
}

export interface JpFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: JpTranslatedText;
  readonly countryCode: string | null;
}

export interface JpDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  /** Exact CSV decimal text of the degressive factor; null when absent. */
  readonly methodProgressFactor: string | null;
}

export interface JpRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo's default is 100 when the cell is empty. */
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  /** Tax tag names, split on the CSV's '||' separator. */
  readonly tagNames: readonly string[];
  readonly useInTaxClosing: boolean | null;
}

export interface JpTaxBundleRow {
  readonly xmlid: string;
  readonly name: JpTranslatedText;
  readonly description: JpTranslatedText | null;
  readonly invoiceLabel: JpTranslatedText | null;
  readonly sequence: number | null;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly amountType: string;
  /** Exact CSV decimal text; null when absent (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean | null;
  readonly includeBaseAmount: boolean;
  readonly isBaseAffected: boolean;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly JpRepartitionBundleRow[];
}

export interface JpBundleCounts {
  readonly accountRows: number;
  readonly accountTags: number;
  readonly depreciationModels: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly distinctTagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

interface JpRawBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly counts: JpBundleCounts;
  readonly accounts: readonly JpAccountBundleRow[];
  readonly accountTags: readonly JpAccountTagBundleRow[];
  readonly taxGroups: readonly JpTaxGroupBundleRow[];
  readonly fiscalPositions: readonly JpFiscalPositionBundleRow[];
  readonly depreciationModels: readonly JpDepreciationModelBundleRow[];
  readonly taxes: readonly JpTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as JpRawBundle;

export const JP_PROVENANCE = bundle.provenance;
export const JP_COUNTS: JpBundleCounts = bundle.counts;
export const JP_ACCOUNTS: readonly JpAccountBundleRow[] = bundle.accounts;
export const JP_ACCOUNT_TAGS: readonly JpAccountTagBundleRow[] = bundle.accountTags;
export const JP_TAX_GROUPS: readonly JpTaxGroupBundleRow[] = bundle.taxGroups;
export const JP_FISCAL_POSITIONS: readonly JpFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const JP_DEPRECIATION_MODELS: readonly JpDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const JP_TAXES: readonly JpTaxBundleRow[] = bundle.taxes;
/** Distinct tax tag names referenced by tax repartition lines, sorted. */
export const JP_TAG_NAMES: readonly string[] = bundle.tagNames;
