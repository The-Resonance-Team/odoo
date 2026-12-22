// South Africa chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_za/data/template/account.account-za.csv (119 accounts)
//   addons/l10n_za/data/template/account.tax.group-za.csv (2 tax groups)
//   addons/l10n_za/data/template/account.tax-za.csv
//     (16 percent taxes, 64 repartition lines: 4 per tax, the first inline on
//     the tax row and three continuation rows)
//   addons/l10n_za/data/account.account.tag.csv (16 standalone tax tags)
// Distinct tag names referenced by the repartition lines: 21, exactly the 21
// tag names created by the tax report's tax_tags expressions. The standalone
// ST1..PT18 tags of account.account.tag.csv are not referenced by the tax CSV
// or the report; they are carried verbatim because the module declares them.
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running
// generate/bundle.ts against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** A translatable Odoo text. l10n_za ships English only. */
export interface ZaTranslatedText {
  readonly en_US?: string;
}

/** One account.account template row of account.account-za.csv. */
export interface ZaAccountBundleRow {
  readonly xmlid: string;
  readonly name: ZaTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
}

/** One account.tax.group template row of account.tax.group-za.csv. */
export interface ZaTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: ZaTranslatedText;
  readonly countryCode: string;
}

/** One account.tax.repartition.line row of a tax template. */
export interface ZaRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** CSV decimal text; Odoo's default is 100. */
  readonly factorPercent: string;
  /** Null when the CSV gives no value (the ORM default applies). */
  readonly useInTaxClosing: boolean | null;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

/** One account.tax template row of account.tax-za.csv, with its repartition lines. */
export interface ZaTaxBundleRow {
  readonly xmlid: string;
  readonly name: ZaTranslatedText;
  readonly description: ZaTranslatedText | null;
  readonly invoiceLabel: ZaTranslatedText | null;
  /** Exact CSV decimal text (e.g. "15.0"); null when the CSV leaves it empty. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly ZaRepartitionBundleRow[];
}

interface ZaRawBundle {
  readonly accounts: readonly ZaAccountBundleRow[];
  readonly taxGroups: readonly ZaTaxGroupBundleRow[];
  readonly taxes: readonly ZaTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as ZaRawBundle;

/** 119 accounts of account.account-za.csv, in file order. */
export const ZA_ACCOUNTS: readonly ZaAccountBundleRow[] = bundle.accounts;
/** The VAT 0% and VAT 15% groups of account.tax.group-za.csv. */
export const ZA_TAX_GROUPS: readonly ZaTaxGroupBundleRow[] = bundle.taxGroups;
/** 16 taxes of account.tax-za.csv, in file order. */
export const ZA_TAXES: readonly ZaTaxBundleRow[] = bundle.taxes;
/** The 16 standalone tag names of account.account.tag.csv. */
export const ZA_TAG_NAMES: readonly string[] = bundle.tagNames;
