// Ireland chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_ie/data/template/account.account-ie.csv (145 accounts)
//   addons/l10n_ie/data/template/account.tax-ie.csv
//     (44 percent taxes: 16 sale + 28 purchase; 190 repartition lines
//     counting the inline first line on each tax row plus 146 continuation
//     rows; 8 tax tag names; 42 tax-alternative links; 66 tax-to-position
//     links)
//   addons/l10n_ie/data/template/account.tax.group-ie.csv (5 groups)
//   addons/l10n_ie/data/template/account.fiscal.position-ie.csv (4 positions)
//   addons/l10n_ie/data/account.account.tag.csv (81 account tags)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Odoo translated text; the IE CSVs only carry the en_US source. */
export interface IeTranslatedText {
  readonly en_US?: string;
}

/** One account.account.tag row of account.account.tag.csv. */
export interface IeAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: IeTranslatedText;
  /** 'accounts' for every IE tag; tax tags are created from names instead. */
  readonly applicability: string;
  readonly countryCode: string | null;
}

/** One account.account row of account.account-ie.csv. */
export interface IeAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: IeTranslatedText;
  readonly accountType: string;
  /** Odoo Boolean cell; null means the column was empty (Odoo default False). */
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  /**
   * account.account.tag xmlids. This module's own tags are bare record ids
   * (l10n_ie_account_tag_x); tags of other modules keep the full xmlid
   * (account.account_tag_investing).
   */
  readonly tagXmlids: readonly string[];
}

/** One account.tax.group row of account.tax.group-ie.csv. */
export interface IeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: IeTranslatedText;
  readonly countryCode: string | null;
}

/** One account.fiscal.position row of account.fiscal.position-ie.csv. */
export interface IeFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: IeTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Odoo default True when the CSV has no column. */
  readonly active: boolean;
  readonly countryCode: string | null;
  /** country_group_id xmlid; account.europe_vat for the EU positions. */
  readonly countryGroupXmlid: string | null;
}

/** One account.tax.repartition.line row, grouped under its tax by slash paths. */
export interface IeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One account.tax row of account.tax-ie.csv with its repartition lines. */
export interface IeTaxBundleRow {
  readonly xmlid: string;
  readonly name: IeTranslatedText;
  readonly description: IeTranslatedText | null;
  readonly invoiceLabel: IeTranslatedText | null;
  readonly invoiceLegalNotes: string | null;
  /** Exact CSV decimal text; null when empty (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /** Null when absent: Odoo default 1. */
  readonly sequence: number | null;
  readonly taxScope: string | null;
  readonly active: boolean;
  readonly includeBaseAmount: boolean;
  readonly fiscalPositionXmlids: readonly string[];
  /** Taxes this one replaces (original_tax_ids; this tax is the destination). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly IeRepartitionBundleRow[];
}

/** Row totals the generator asserts against the pinned source. */
export interface IeBundleCounts {
  readonly accountRows: number;
  readonly accountTags: number;
  readonly accountTagLinks: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly saleTaxes: number;
  readonly purchaseTaxes: number;
  readonly percentTaxes: number;
  readonly groupTaxes: number;
  readonly repartitionLines: number;
  readonly taxTagNames: number;
  readonly taxAlternativeLinks: number;
  readonly fiscalPositionLinks: number;
}

interface IeRawBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: IeBundleCounts;
  readonly accountTags: readonly IeAccountTagBundleRow[];
  readonly accounts: readonly IeAccountBundleRow[];
  readonly taxGroups: readonly IeTaxGroupBundleRow[];
  readonly fiscalPositions: readonly IeFiscalPositionBundleRow[];
  readonly taxes: readonly IeTaxBundleRow[];
  readonly taxTagNames: readonly string[];
}

const bundle = rawBundle as unknown as IeRawBundle;

export const IE_PROVENANCE: Record<string, unknown> = bundle.provenance;
export const IE_COUNTS: IeBundleCounts = bundle.counts;
export const IE_ACCOUNT_TAGS: readonly IeAccountTagBundleRow[] = bundle.accountTags;
export const IE_ACCOUNTS: readonly IeAccountBundleRow[] = bundle.accounts;
export const IE_TAX_GROUPS: readonly IeTaxGroupBundleRow[] = bundle.taxGroups;
export const IE_FISCAL_POSITIONS: readonly IeFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const IE_TAXES: readonly IeTaxBundleRow[] = bundle.taxes;
export const IE_TAX_TAG_NAMES: readonly string[] = bundle.taxTagNames;
