// Uzbekistan chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_uz/data/template/account.account-uz.csv
//     (274 accounts, 274 distinct 4-digit codes, 15 account types, 258 tag
//     links over 63 distinct tags, 2 non_trade rows, en/uz/ru names)
//   addons/l10n_uz/data/template/account.tax-uz.csv
//     (4 percent taxes -- 3 sale, 1 purchase -- with 16 repartition lines:
//     4 per tax, the first inline on the tax row plus 3 continuation rows)
//   addons/l10n_uz/data/template/account.tax.group-uz.csv (3 groups, all UZ)
//   addons/l10n_uz/data/account.account.tag.csv (91 tags, all UZ, all
//     applicability "accounts")
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/** Translation map; Odoo's language codes for l10n_uz are en_US, uz and ru. */
export interface UzTranslatedText {
  readonly en_US?: string;
  readonly uz?: string;
  readonly ru?: string;
}

/** One row of account.account-uz.csv (the chart template's account definitions). */
export interface UzAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: UzTranslatedText;
  readonly accountType: string;
  /** Account tags, module-qualified exactly as the CSV references them. */
  readonly tagXmlids: readonly string[];
  /** Explicit CSV value; null means the Odoo field default applies. */
  readonly nonTrade: boolean | null;
}

/** One row of account.tax.group-uz.csv. */
export interface UzTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: UzTranslatedText;
  readonly countryCode: string;
}

/** One repartition line of a tax (repartition_line_ids/* CSV columns). */
export interface UzRepartitionBundleRow {
  readonly documentType: string;
  /** Exact CSV decimal text; Odoo default 100 when the row has no value. */
  readonly factorPercent: string;
  readonly repartitionType: string;
  readonly accountXmlid: string | null;
}

/** One tax of account.tax-uz.csv with its ordered repartition lines. */
export interface UzTaxBundleRow {
  readonly xmlid: string;
  readonly name: UzTranslatedText;
  readonly invoiceLabel: UzTranslatedText | null;
  readonly typeTaxUse: string;
  readonly amountType: string;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly taxGroupXmlid: string | null;
  readonly repartitionLines: readonly UzRepartitionBundleRow[];
}

/** One row of account.account.tag.csv, keyed by its module-qualified xmlid. */
export interface UzAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: UzTranslatedText;
  readonly applicability: string;
  readonly countryCode: string;
}

export interface UzBundleCounts {
  readonly accountRows: number;
  readonly distinctAccountCodes: number;
  readonly accountTypes: number;
  readonly accountTagLinks: number;
  readonly tagsReferenced: number;
  readonly nonTradeAccounts: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly saleTaxes: number;
  readonly purchaseTaxes: number;
  readonly tags: number;
}

export interface UzBundleProvenance {
  readonly addon: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface UzRawBundle {
  readonly provenance: UzBundleProvenance;
  readonly counts: UzBundleCounts;
  readonly accounts: readonly UzAccountBundleRow[];
  readonly taxGroups: readonly UzTaxGroupBundleRow[];
  readonly taxes: readonly UzTaxBundleRow[];
  readonly tags: readonly UzAccountTagBundleRow[];
}

const bundle = rawBundle as unknown as UzRawBundle;

export const UZ_PROVENANCE: UzBundleProvenance = bundle.provenance;
export const UZ_COUNTS: UzBundleCounts = bundle.counts;
export const UZ_ACCOUNTS: readonly UzAccountBundleRow[] = bundle.accounts;
export const UZ_TAX_GROUPS: readonly UzTaxGroupBundleRow[] = bundle.taxGroups;
export const UZ_TAXES: readonly UzTaxBundleRow[] = bundle.taxes;
export const UZ_ACCOUNT_TAGS: readonly UzAccountTagBundleRow[] = bundle.tags;
