// Vietnam chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_vn/data/template/account.account-vn.csv (301 accounts)
//   addons/l10n_vn/data/template/account.tax.group-vn.csv (7 tax groups)
//   addons/l10n_vn/data/template/account.tax-vn.csv
//     (31 taxes: 23 percent leaves + 8 groups; 92 repartition lines counting
//     the inline first line on each leaf tax row plus 69 continuation rows)
//   addons/l10n_vn/data/account_tax_report_data.xml (29 tax_tags formulas;
//     every distinct tax-CSV tag name verified present after stripping a
//     leading '-'; report-only extras MHND_VAT_0/MHNK_VAT_0 not loaded here)
// Distinct repartition tag names: 27. Data lives in bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
// Regenerate only by re-running the one-off generator against the pinned
// commit and re-verifying every count.
import rawBundle from './bundle.json';

export interface VnTranslatedText {
  readonly en_US?: string;
  readonly vi_VN?: string;
}

export interface VnAccountBundleRow {
  readonly xmlid: string;
  readonly name: VnTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly parentXmlid: string | null;
}

export interface VnTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: VnTranslatedText;
  readonly countryCode: string;
}

export interface VnRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface VnTaxBundleRow {
  readonly xmlid: string;
  readonly name: VnTranslatedText;
  readonly description: VnTranslatedText | null;
  readonly invoiceLabel: VnTranslatedText | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0 applies). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly includeBaseAmount: boolean;
  readonly repartitionLines: readonly VnRepartitionBundleRow[];
}

interface VnRawBundle {
  readonly accounts: readonly VnAccountBundleRow[];
  readonly taxGroups: readonly VnTaxGroupBundleRow[];
  readonly taxes: readonly VnTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as VnRawBundle;

export const VN_ACCOUNTS: readonly VnAccountBundleRow[] = bundle.accounts;
export const VN_TAX_GROUPS: readonly VnTaxGroupBundleRow[] = bundle.taxGroups;
export const VN_TAXES: readonly VnTaxBundleRow[] = bundle.taxes;
export const VN_TAG_NAMES: readonly string[] = bundle.tagNames;
