// Australia chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_au/data/template/account.account-au.csv (124 accounts,
//     5-digit codes, 44 account-to-default-tax links, 1 account tag link)
//   addons/l10n_au/data/template/account.tax-au.csv
//     (38 taxes: 11 sale + 26 purchase + 1 none (DGST); 22 percent, 8
//     division, 8 group; 122 repartition lines; 16 tax children links;
//     17 tax-alternative links; 38 tax-to-position links)
//   addons/l10n_au/data/template/account.tax.group-au.csv (4 groups)
//   addons/l10n_au/data/template/account.fiscal.position-au.csv (4 positions)
//   addons/l10n_au/data/template/account.depreciation.model-au.csv (6 models)
//   addons/l10n_au/data/account.account.tag.csv (1 account tag)
//   addons/l10n_au/data/account_tax_template_data.xml (2 tax tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Odoo translated text; the AU CSVs only carry the en_US source. */
export interface AuTranslatedText {
  readonly en_US?: string;
}

/** One account.account.tag row (the CSV row plus the two XML tax tags). */
export interface AuAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: AuTranslatedText;
  /** 'accounts' for the DGST tag; 'taxes' for Service and Tax Withheld. */
  readonly applicability: string;
  readonly countryCode: string | null;
}

/** One account.account row of account.account-au.csv. */
export interface AuAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: AuTranslatedText;
  readonly accountType: string;
  /** Odoo Boolean cell; null means the column was empty (Odoo default False). */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /**
   * account.account.tag xmlids. This module's own tags are bare record ids
   * (account_tag_dgst); tags of other modules keep the full xmlid.
   */
  readonly tagXmlids: readonly string[];
  /** Default taxes of the account (account.tax xmlids, tax_ids column). */
  readonly taxXmlids: readonly string[];
  readonly depreciationModelXmlid: string | null;
}

/** One account.depreciation.model row of account.depreciation.model-au.csv. */
export interface AuDepreciationModelBundleRow {
  readonly xmlid: string;
  readonly method: string;
  readonly methodNumber: number | null;
  readonly methodPeriod: number | null;
  readonly methodProgressFactor: string | null;
}

/** One account.tax.group row of account.tax.group-au.csv. */
export interface AuTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: AuTranslatedText;
  readonly countryCode: string | null;
}

/** One account.fiscal.position row of account.fiscal.position-au.csv. */
export interface AuFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: AuTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Odoo default True when the CSV has no column. */
  readonly active: boolean;
  readonly countryCode: string | null;
  readonly countryGroupXmlid: string | null;
}

/** One account.tax.repartition.line row, grouped under its tax by slash paths. */
export interface AuRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  /** Tag names/refs verbatim, split on the '||' delimiter. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One account.tax row of account.tax-au.csv with its repartition lines. */
export interface AuTaxBundleRow {
  readonly xmlid: string;
  readonly name: AuTranslatedText;
  readonly description: AuTranslatedText | null;
  readonly invoiceLabel: AuTranslatedText | null;
  /** Exact CSV decimal text; null when empty (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly priceIncludeOverride: string | null;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly taxGroupXmlid: string | null;
  /** Null when absent: Odoo default 1. */
  readonly sequence: number | null;
  readonly active: boolean;
  readonly includeBaseAmount: boolean;
  /** Taxes this group tax is made of (children_tax_ids). */
  readonly childrenTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this one replaces (original_tax_ids; this tax is the destination). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly AuRepartitionBundleRow[];
}

/** Row totals the generator asserts against the pinned source. */
export interface AuBundleCounts {
  readonly accountRows: number;
  readonly accountTags: number;
  readonly accountTagLinks: number;
  readonly accountTaxLinks: number;
  readonly depreciationModels: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly saleTaxes: number;
  readonly purchaseTaxes: number;
  readonly noneTaxes: number;
  readonly percentTaxes: number;
  readonly divisionTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly taxTagNames: number;
  readonly taxAlternativeLinks: number;
  readonly taxChildrenLinks: number;
  readonly fiscalPositionLinks: number;
}

interface AuRawBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: AuBundleCounts;
  readonly accountTags: readonly AuAccountTagBundleRow[];
  readonly accounts: readonly AuAccountBundleRow[];
  readonly depreciationModels: readonly AuDepreciationModelBundleRow[];
  readonly taxGroups: readonly AuTaxGroupBundleRow[];
  readonly fiscalPositions: readonly AuFiscalPositionBundleRow[];
  readonly taxes: readonly AuTaxBundleRow[];
  readonly taxTagNames: readonly string[];
}

const bundle = rawBundle as unknown as AuRawBundle;

export const AU_PROVENANCE: Record<string, unknown> = bundle.provenance;
export const AU_COUNTS: AuBundleCounts = bundle.counts;
export const AU_ACCOUNT_TAGS: readonly AuAccountTagBundleRow[] = bundle.accountTags;
export const AU_ACCOUNTS: readonly AuAccountBundleRow[] = bundle.accounts;
export const AU_DEPRECIATION_MODELS: readonly AuDepreciationModelBundleRow[] =
  bundle.depreciationModels;
export const AU_TAX_GROUPS: readonly AuTaxGroupBundleRow[] = bundle.taxGroups;
export const AU_FISCAL_POSITIONS: readonly AuFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const AU_TAXES: readonly AuTaxBundleRow[] = bundle.taxes;
export const AU_TAX_TAG_NAMES: readonly string[] = bundle.taxTagNames;
