// Malaysia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_my/data/template/account.account-my.csv (239 accounts)
//   addons/l10n_my/data/template/account.tax-my.csv
//     (35 taxes: 32 percent + 3 code; 140 repartition lines; 38 distinct tag
//     names; 21 tax-alternative links; 24 tax-to-fiscal-position links)
//   addons/l10n_my/data/template/account.tax.group-my.csv (10 groups)
//   addons/l10n_my/data/template/account.fiscal.position-my.csv (5 positions)
//   addons/l10n_my/data/template/account.depreciation.model-my.csv (6 models)
//   addons/l10n_my/data/account.account.tag.csv (7 tags; ids are bare
//     template ids, Odoo prefixes them with l10n_my)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** English source text plus its ms_MY translation when the source has one. */
export interface MyTranslatedText {
  readonly en_US?: string;
  readonly ms_MY?: string;
}

export interface MyAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
  readonly accountType: string;
  readonly description: string;
  readonly reconcile: boolean | null;
  readonly active: boolean | null;
  readonly nonTrade: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
  /** Raw CSV tag references: bare template ids or module-qualified xmlids. */
  readonly tagXmlids: readonly string[];
}

export interface MyAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly applicability: string;
  readonly countryCode: string | null;
}

export interface MyTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly countryCode: string;
}

export interface MyFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly autoApply: boolean;
  /** Null for the four positions with no country. */
  readonly countryCode: string | null;
}

export interface MyDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number;
  readonly methodPeriod: number;
  /** Exact CSV decimal text; null when Odoo applies its default. */
  readonly methodProgressFactor: string | null;
}

export interface MyRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface MyTaxBundleRow {
  readonly xmlid: string;
  readonly name: string;
  readonly description: string | null;
  readonly invoiceLabel: string | null;
  /** Exact CSV decimal text; null for code taxes (no amount). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly active: boolean;
  readonly sequence: number;
  readonly taxGroupXmlid: string | null;
  /** Taxes this one replaces (`original_tax_ids`; dest = this tax). */
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  /** Python code formula for `amount_type=code`, else null. */
  readonly formula: string | null;
  readonly repartitionLines: readonly MyRepartitionBundleRow[];
}

export interface MyBundleCounts {
  readonly accountRows: number;
  readonly accountTags: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly depreciationModels: number;
  readonly taxes: number;
  readonly percentTaxes: number;
  readonly codeTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly alternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

interface RawBundle {
  provenance: Record<string, unknown>;
  counts: MyBundleCounts;
  accounts: MyAccountBundleRow[];
  accountTags: MyAccountTagBundleRow[];
  taxGroups: MyTaxGroupBundleRow[];
  fiscalPositions: MyFiscalPositionBundleRow[];
  depreciationModels: MyDepreciationModelBundleRow[];
  taxes: MyTaxBundleRow[];
  tagNames: string[];
}

const bundle = rawBundle as unknown as RawBundle;

export const MY_PROVENANCE: Record<string, unknown> = bundle.provenance;
export const MY_COUNTS: MyBundleCounts = bundle.counts;
export const MY_ACCOUNTS: readonly MyAccountBundleRow[] = bundle.accounts;
export const MY_ACCOUNT_TAGS: readonly MyAccountTagBundleRow[] = bundle.accountTags;
export const MY_TAX_GROUPS: readonly MyTaxGroupBundleRow[] = bundle.taxGroups;
export const MY_FISCAL_POSITIONS: readonly MyFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const MY_DEPRECIATION_MODELS: readonly MyDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const MY_TAXES: readonly MyTaxBundleRow[] = bundle.taxes;
/** Distinct tax tag names across all tax repartition lines, first-seen order. */
export const MY_TAG_NAMES: readonly string[] = bundle.tagNames;

const accountByXmlid = new Map(MY_ACCOUNTS.map((row) => [row.xmlid, row]));
const taxByXmlid = new Map(MY_TAXES.map((row) => [row.xmlid, row]));

/** One account bundle row by its template xmlid, or undefined. */
export function myAccount(xmlid: string): MyAccountBundleRow | undefined {
  return accountByXmlid.get(xmlid);
}

/** One tax bundle row by its template xmlid, or undefined. */
export function myTax(xmlid: string): MyTaxBundleRow | undefined {
  return taxByXmlid.get(xmlid);
}
