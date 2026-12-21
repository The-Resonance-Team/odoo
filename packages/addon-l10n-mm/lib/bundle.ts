// Myanmar chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by a one-off
// generator over:
//   addons/l10n_mm/data/template/account.account-mm.csv (131 accounts,
//     code_digits '4', with the Myanmar name translations and account tags)
//   addons/l10n_mm/data/template/account.tax.group-mm.csv (10 groups, base.mm)
//   addons/l10n_mm/data/template/account.tax-mm.csv (18 taxes: 8 sale and 10
//     purchase; 72 repartition lines counting the inline first line on each tax
//     row plus the 54 continuation rows; no tag column, no children)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. The ORM loader, views and reports are out of
// scope (docs/diff/l10n-mm.md).
import rawBundle from './bundle.json';

/** A translated CSV text column: the en_US msgid plus the Myanmar translation. */
export interface MmTranslatedText {
  readonly en_US?: string;
  readonly my_MM?: string;
}

/** One account.account template row (account.account-mm.csv). */
export interface MmAccountBundleRow {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly active: boolean | null;
  readonly code: string;
  readonly name: MmTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  /** Account/product tag xmlids (not tax tags). */
  readonly tagXmlids: readonly string[];
  readonly nonTrade: boolean | null;
}

/** One account.tax.group template row (account.tax.group-mm.csv). */
export interface MmTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MmTranslatedText;
  readonly countryCode: string | null;
}

/** One tax repartition line, inline on the tax row or a continuation row. */
export interface MmRepartitionBundleRow {
  /** Raw CSV value; empty means Odoo's 100 default. */
  readonly factorPercent: string | null;
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
  readonly useInTaxClosing: boolean | null;
}

/** One account.tax template row with its repartition lines. */
export interface MmTaxBundleRow {
  readonly xmlid: string;
  readonly name: MmTranslatedText;
  readonly description: MmTranslatedText | null;
  readonly invoiceLabel: string | null;
  readonly typeTaxUse: string;
  readonly taxScope: string | null;
  readonly amountType: string;
  readonly amount: string | null;
  readonly taxGroupXmlid: string | null;
  readonly isWithholdingTax: boolean | null;
  readonly active: boolean | null;
  readonly countryCode: string | null;
  readonly repartitionLines: readonly MmRepartitionBundleRow[];
}

/** Row counts of the three template files. */
export interface MmBundleCounts {
  readonly accountRows: number;
  readonly taxGroups: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
}

interface MmBundle {
  readonly provenance: { readonly odooCommit: string; readonly sources: readonly string[] };
  readonly counts: MmBundleCounts;
  readonly accounts: readonly MmAccountBundleRow[];
  readonly taxGroups: readonly MmTaxGroupBundleRow[];
  readonly taxes: readonly MmTaxBundleRow[];
}

const bundle = rawBundle as unknown as MmBundle;

export const MM_PROVENANCE = bundle.provenance;
export const MM_COUNTS: MmBundleCounts = bundle.counts;
export const MM_ACCOUNTS: readonly MmAccountBundleRow[] = bundle.accounts;
export const MM_TAX_GROUPS: readonly MmTaxGroupBundleRow[] = bundle.taxGroups;
export const MM_TAXES: readonly MmTaxBundleRow[] = bundle.taxes;
