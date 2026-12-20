// Italian chart and tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) sources under
// addons/l10n_it:
//   data/account_account_tag.xml (17 account.account.tag records)
//   data/template/account.account-it.csv (189 accounts)
//   data/template/account.tax.group-it.csv (14 tax groups)
//   data/template/account.fiscal.position-it.csv (6 fiscal positions)
//   data/template/account.tax-it.csv (110 taxes, 526 repartition lines,
//     counting the inline first line on each tax row plus continuation rows)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned sources and re-verifying every count.
//
// Xmlids are the template-local ids of the module (the l10n_it. prefix is
// stripped) except external references such as base.it and account.europe_vat,
// which keep their module-qualified form. A null value means the CSV cell was
// empty, i.e. Odoo's field default applies (active True, reconcile False,
// non_trade False, include_base_amount False, amount 0.0 for group taxes).
import rawBundle from './bundle.json';

/** A translated Odoo text: en_US is the msgid, it_IT the Italian translation. */
export interface ItTranslatedText {
  readonly en_US?: string;
  readonly it_IT?: string;
}

export interface ItAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: ItTranslatedText;
  readonly applicability: string | null;
}

export interface ItAccountBundleRow {
  readonly xmlid: string;
  readonly code: string;
  readonly name: ItTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
  readonly tagXmlids: readonly string[];
}

export interface ItTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: ItTranslatedText;
  readonly countryXmlid: string | null;
  readonly precedingSubtotal: ItTranslatedText | null;
  readonly posReceiptLabel: string | null;
}

export interface ItFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: ItTranslatedText;
  readonly sequence: number | null;
  readonly autoApply: boolean;
  readonly vatRequired: boolean | null;
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
  readonly note: ItTranslatedText | null;
}

export interface ItRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
  readonly factorPercent: string | null;
}

export interface ItTaxBundleRow {
  readonly xmlid: string;
  readonly description: ItTranslatedText | null;
  readonly invoiceLabel: string | null;
  readonly name: ItTranslatedText;
  readonly sequence: number | null;
  /** Exact CSV decimal text; null for group taxes (Odoo amount default 0.0). */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly active: boolean | null;
  readonly taxScope: string | null;
  readonly childrenTaxXmlids: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly priceIncludeOverride: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly taxExigibility: string | null;
  readonly cashBasisTransitionAccountXmlid: string | null;
  readonly includeBaseAmount: boolean | null;
  readonly exemptReason: string | null;
  readonly repartitionLines: readonly ItRepartitionBundleRow[];
}

interface ItRawBundle {
  readonly accountTags: readonly ItAccountTagBundleRow[];
  readonly accounts: readonly ItAccountBundleRow[];
  readonly taxGroups: readonly ItTaxGroupBundleRow[];
  readonly fiscalPositions: readonly ItFiscalPositionBundleRow[];
  readonly taxes: readonly ItTaxBundleRow[];
}

const bundle = rawBundle as unknown as ItRawBundle;

export const IT_ACCOUNT_TAGS: readonly ItAccountTagBundleRow[] = bundle.accountTags;
export const IT_ACCOUNTS: readonly ItAccountBundleRow[] = bundle.accounts;
export const IT_TAX_GROUPS: readonly ItTaxGroupBundleRow[] = bundle.taxGroups;
export const IT_FISCAL_POSITIONS: readonly ItFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const IT_TAXES: readonly ItTaxBundleRow[] = bundle.taxes;

/** Row counts of the generated bundle, pinned by tests/bundle.test.ts. */
export const IT_BUNDLE_COUNTS = {
  accountTags: IT_ACCOUNT_TAGS.length,
  accounts: IT_ACCOUNTS.length,
  taxGroups: IT_TAX_GROUPS.length,
  fiscalPositions: IT_FISCAL_POSITIONS.length,
  taxes: IT_TAXES.length,
  repartitionLines: IT_TAXES.reduce((total, tax) => total + tax.repartitionLines.length, 0),
} as const;
