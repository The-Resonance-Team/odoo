// Ukraine chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/bundle.ts:
//   addons/l10n_ua/data/template/account.account-ua_psbo.csv (383 rows:
//     51 inactive account groups + 332 active accounts, each with a code)
//   addons/l10n_ua/data/template/account.tax.group-ua_psbo.csv (7 groups,
//     all country_id base.ua)
//   addons/l10n_ua/data/template/account.tax-ua_psbo.csv (13 taxes: 12 with
//     4 repartition lines each = 48 lines, 1 with none; no tag, children,
//     factor or closing columns)
//   addons/l10n_ua/data/account_account_tag_data.xml (1 account tag)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface UaTranslatedText {
  readonly en_US?: string;
  readonly uk_UA?: string;
}

export interface UaAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  /** Odoo Boolean: null when the CSV leaves the column empty (Odoo default). */
  readonly active: boolean | null;
  readonly code: string | null;
  readonly name: UaTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  /**
   * `account.account.tag` references exactly as the CSV writes them. Unlike
   * chart-template rows, the tag is ordinary XML data with a module-qualified
   * xmlid (`l10n_ua.acc_tag_vat`).
   */
  readonly tagXmlids: readonly string[];
}

export interface UaTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: UaTranslatedText;
  readonly countryCode: string;
}

export interface UaRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
}

export interface UaTaxBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: UaTranslatedText;
  readonly description: UaTranslatedText | null;
  readonly invoiceLabel: UaTranslatedText | null;
  /** Exact CSV decimal text; null when the column is empty (Odoo amount default). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  /**
   * The CSV sets only repartition_type, document_type and account_id;
   * factor_percent (100) and use_in_tax_closing (true) stay Odoo defaults.
   */
  readonly repartitionLines: readonly UaRepartitionBundleRow[];
}

export interface UaAccountTagBundleRow {
  /** Module-qualified Odoo xmlid, e.g. `l10n_ua.acc_tag_vat`. */
  readonly xmlid: string;
  readonly name: UaTranslatedText;
  readonly applicability: string;
}

export interface UaBundleCounts {
  readonly accountRows: number;
  readonly accountGroups: number;
  readonly activeAccounts: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly taxesWithRepartition: number;
  readonly repartitionLines: number;
  readonly accountTags: number;
  readonly accountTagLinks: number;
}

export interface UaProvenance {
  readonly odooCommit: string;
  readonly sources: readonly string[];
  readonly templateDefaults: string;
}

interface UaRawBundle {
  readonly provenance: UaProvenance;
  readonly counts: UaBundleCounts;
  readonly accounts: readonly UaAccountBundleRow[];
  readonly taxGroups: readonly UaTaxGroupBundleRow[];
  readonly taxes: readonly UaTaxBundleRow[];
  readonly accountTags: readonly UaAccountTagBundleRow[];
}

const bundle = rawBundle as unknown as UaRawBundle;

export const UA_PROVENANCE: UaProvenance = bundle.provenance;
export const UA_COUNTS: UaBundleCounts = bundle.counts;
export const UA_ACCOUNTS: readonly UaAccountBundleRow[] = bundle.accounts;
export const UA_TAX_GROUPS: readonly UaTaxGroupBundleRow[] = bundle.taxGroups;
export const UA_TAXES: readonly UaTaxBundleRow[] = bundle.taxes;
export const UA_ACCOUNT_TAGS: readonly UaAccountTagBundleRow[] = bundle.accountTags;
