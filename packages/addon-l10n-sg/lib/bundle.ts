// Singapore chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from the pinned Odoo 20 l10n_sg sources by
// generate/bundle.ts:
//   data/template/account.account-sg.csv (223 accounts)
//   data/template/account.tax.group-sg.csv (5 tax groups)
//   data/template/account.tax-sg.csv (41 taxes: 36 percent leaves + 5 groups;
//     144 repartition lines, 14 distinct tag names)
//   data/template/account.fiscal.position-sg.csv (2 fiscal positions)
//   data/template/account.depreciation.model-sg.csv (6 depreciation models)
//   data/account.account.tag.csv (4 account tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned checkout and re-verifying every count.
import rawBundle from './bundle.json';

export interface SgTranslatedText {
  readonly en_US?: string;
}

export interface SgAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: SgTranslatedText;
  /** Odoo xmlids of account.account.tag rows, e.g. account.account_tag_investing. */
  readonly tagXmlids: readonly string[];
  readonly accountType: string;
  readonly description: string | null;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly active: boolean | null;
  readonly parentXmlid: string | null;
  readonly depreciationModelXmlid: string | null;
}

export interface SgAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: SgTranslatedText;
  readonly applicability: string;
  readonly countryCode: string | null;
}

export interface SgTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: SgTranslatedText;
  readonly countryCode: string;
}

export interface SgRepartitionBundleRow {
  readonly factorPercent: string | null;
  readonly repartitionType: string;
  readonly documentType: string;
  /** Tax tag names, from the '||'-separated tag_ids value. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  readonly useInTaxClosing: boolean | null;
}

export interface SgTaxBundleRow {
  readonly xmlid: string;
  readonly name: SgTranslatedText;
  readonly active: boolean | null;
  readonly description: SgTranslatedText | null;
  readonly invoiceLabel: SgTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly ublCiiTaxCategoryCode: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly childrenTaxXmlids: readonly string[];
  readonly repartitionLines: readonly SgRepartitionBundleRow[];
}

export interface SgFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: SgTranslatedText;
  readonly autoApply: boolean | null;
  readonly countryCode: string | null;
}

export interface SgDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: string;
  readonly methodPeriod: string;
  readonly methodProgressFactor: string | null;
}

interface SgRawBundle {
  readonly accounts: readonly SgAccountBundleRow[];
  readonly accountTags: readonly SgAccountTagBundleRow[];
  readonly taxGroups: readonly SgTaxGroupBundleRow[];
  readonly taxes: readonly SgTaxBundleRow[];
  readonly fiscalPositions: readonly SgFiscalPositionBundleRow[];
  readonly depreciationModels: readonly SgDepreciationModelBundleRow[];
  readonly tagNames: readonly string[];
  readonly accountTagXmlids: readonly string[];
}

const bundle = rawBundle as unknown as SgRawBundle;

export const SG_ACCOUNTS: readonly SgAccountBundleRow[] = bundle.accounts;
export const SG_ACCOUNT_TAGS: readonly SgAccountTagBundleRow[] = bundle.accountTags;
export const SG_TAX_GROUPS: readonly SgTaxGroupBundleRow[] = bundle.taxGroups;
export const SG_TAXES: readonly SgTaxBundleRow[] = bundle.taxes;
export const SG_FISCAL_POSITIONS: readonly SgFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const SG_DEPRECIATION_MODELS: readonly SgDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const SG_TAG_NAMES: readonly string[] = bundle.tagNames;
export const SG_ACCOUNT_TAG_XMLIDS: readonly string[] = bundle.accountTagXmlids;

/** Counts pinned by generate/bundle.ts and tests/bundle.test.ts. */
export const SG_COUNTS = {
  accounts: SG_ACCOUNTS.length,
  accountTags: SG_ACCOUNT_TAGS.length,
  taxGroups: SG_TAX_GROUPS.length,
  taxes: SG_TAXES.length,
  repartitionLines: SG_TAXES.reduce((total, tax) => total + tax.repartitionLines.length, 0),
  tagNames: SG_TAG_NAMES.length,
  fiscalPositions: SG_FISCAL_POSITIONS.length,
  depreciationModels: SG_DEPRECIATION_MODELS.length,
} as const;
