// Venezuela chart/tax deployment bundle (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee sources:
//   addons/l10n_ve/data/template/account.account-ve.csv (266 accounts)
//   addons/l10n_ve/data/template/account.tax.group-ve.csv (4 tax groups)
//   addons/l10n_ve/data/template/account.tax-ve.csv
//     (8 taxes, all percent; 32 repartition lines, 4 per tax, 12 of them
//     carrying an account. The CSV has no tag_ids, children_tax_ids,
//     include_base_amount or active column, and its fiscal_position_ids and
//     original_tax_ids columns are empty on every row.)
// Data lives in bundle.json (generated deployment data, not linted source);
// this file is its typed surface. Regenerate only by re-running the one-off
// generator against the pinned commit and re-verifying every count.
import rawBundle from './bundle.json';

/**
 * A translated CSV value. `es` is the `@es` column suffix of the Odoo
 * template CSV (chart_template.py:1356-1360); the module's UI translations
 * live in a separate es_419 PO and are not part of the chart data.
 */
export interface VeTranslatedText {
  readonly en_US?: string;
  readonly es?: string;
}

/** One `account.account-ve.csv` row. Columns other than these are absent. */
export interface VeAccountBundleRow {
  readonly xmlid: string;
  readonly name: VeTranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean | null;
}

/** One `account.tax.group-ve.csv` row. */
export interface VeTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: VeTranslatedText;
  readonly countryCode: string;
}

/** One `repartition_line_ids` continuation entry of a tax row. */
export interface VeRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
}

/** One `account.tax-ve.csv` record with its repartition lines. */
export interface VeTaxBundleRow {
  readonly xmlid: string;
  readonly name: VeTranslatedText;
  readonly description: VeTranslatedText | null;
  readonly invoiceLabel: VeTranslatedText | null;
  /** Exact CSV decimal text. */
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly repartitionLines: readonly VeRepartitionBundleRow[];
}

/** Where the bundle came from; the Odoo commit is the fidelity reference. */
export interface VeProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface VeRawBundle {
  readonly provenance: VeProvenance;
  readonly accounts: readonly VeAccountBundleRow[];
  readonly taxGroups: readonly VeTaxGroupBundleRow[];
  readonly taxes: readonly VeTaxBundleRow[];
}

const bundle = rawBundle as unknown as VeRawBundle;

export const VE_PROVENANCE: VeProvenance = bundle.provenance;
export const VE_ACCOUNTS: readonly VeAccountBundleRow[] = bundle.accounts;
export const VE_TAX_GROUPS: readonly VeTaxGroupBundleRow[] = bundle.taxGroups;
export const VE_TAXES: readonly VeTaxBundleRow[] = bundle.taxes;
