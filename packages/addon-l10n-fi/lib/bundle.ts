// Finland chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_fi/data/template/account.account-fi.csv (971 accounts)
//   addons/l10n_fi/data/template/account.tax.group-fi.csv (6 tax groups)
//   addons/l10n_fi/data/template/account.tax-fi.csv
//     (52 percent taxes, 238 repartition lines: one inline first line on each
//     tax row plus continuation rows)
//   addons/l10n_fi/data/template/account.fiscal.position-fi.csv (6 positions)
//   addons/l10n_fi/data/account_account_tag_data.xml (134 account tags after
//     merging duplicate xmlids)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running
// generate/bundle.ts against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translated Odoo char field: the en_US msgid plus the Finnish translation. */
export interface FiTranslatedText {
  readonly en_US?: string;
  readonly fi_FI?: string;
}

/** One account.account.tag record (applicability accounts in this data). */
export interface FiAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: FiTranslatedText;
  readonly applicability: string | null;
}

/** One account.account row; tag xmlids are local to l10n_fi. */
export interface FiAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: FiTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly tagXmlids: readonly string[];
}

/** One account.tax.group row; countryCode is the ISO code of the country ref. */
export interface FiTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: FiTranslatedText;
  readonly countryCode: string | null;
}

/** One account.fiscal.position row. */
export interface FiFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: FiTranslatedText;
  readonly countryCode: string | null;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly sequence: number;
  readonly countryGroupXmlid: string | null;
}

/** One repartition line of an account.tax row. */
export interface FiRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default '100' when the cell is empty. */
  readonly factorPercent: string;
  readonly accountXmlid: string | null;
  /** Tax tag names applied to the line, in CSV order. */
  readonly tagNames: readonly string[];
}

/** One account.tax row with its continuation repartition lines. */
export interface FiTaxBundleRow {
  readonly xmlid: string;
  readonly name: FiTranslatedText;
  readonly description: FiTranslatedText | null;
  readonly invoiceLabel: FiTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly active: boolean;
  readonly includeBaseAmount: boolean;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly repartitionLines: readonly FiRepartitionBundleRow[];
}

interface FiRawBundle {
  readonly accountTags: readonly FiAccountTagBundleRow[];
  readonly accounts: readonly FiAccountBundleRow[];
  readonly taxGroups: readonly FiTaxGroupBundleRow[];
  readonly fiscalPositions: readonly FiFiscalPositionBundleRow[];
  readonly taxes: readonly FiTaxBundleRow[];
  readonly taxTagNames: readonly string[];
}

const bundle = rawBundle as unknown as FiRawBundle;

export const FI_ACCOUNT_TAGS: readonly FiAccountTagBundleRow[] = bundle.accountTags;
export const FI_ACCOUNTS: readonly FiAccountBundleRow[] = bundle.accounts;
export const FI_TAX_GROUPS: readonly FiTaxGroupBundleRow[] = bundle.taxGroups;
export const FI_FISCAL_POSITIONS: readonly FiFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const FI_TAXES: readonly FiTaxBundleRow[] = bundle.taxes;
export const FI_TAX_TAG_NAMES: readonly string[] = bundle.taxTagNames;
