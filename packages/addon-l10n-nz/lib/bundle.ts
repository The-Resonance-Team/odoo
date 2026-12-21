// New Zealand chart/tax deployment bundle (transcribed once; never reads odoo-old at runtime).
//
// Provenance: odoo-old @67611077d3ee, addons/l10n_nz/data/template:
//   account.account-nz.csv      101 accounts (code_digits '5', no parents)
//   account.tax.group-nz.csv      3 tax groups (all country base.nz)
//   account.fiscal.position-nz.csv 2 fiscal positions (domestic NZ, OS null)
//   account.tax-nz.csv           6 taxes, 24 repartition lines (4 per tax:
//                                base/tax x invoice/refund)
// Data lives in bundle.json (deployment data, not linted source); this file
// is its typed surface. Values are the CSV text carried verbatim; Odoo
// defaults apply where the CSV has no column (see each field comment).

import rawBundle from './bundle.json';
import type { NzTranslatedText } from './types';

export interface NzAccountBundleRow {
  /** Bare Odoo xmlid; the module namespace is l10n_nz. */
  readonly xmlid: string;
  readonly code: string;
  readonly name: NzTranslatedText;
  readonly accountType: string;
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

export interface NzTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: NzTranslatedText;
  /** ISO code of the country_id ref (base.nz), or null when unset. */
  readonly countryCode: string | null;
}

export interface NzFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly name: NzTranslatedText;
  /** ISO code of the country_id ref, or null (the OS position sets none). */
  readonly countryCode: string | null;
}

/** One repartition line of an account.tax CSV row. */
export interface NzRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  /** tag_ids split on '||'; empty when the CSV cell is empty. */
  readonly tagNames: readonly string[];
  readonly accountXmlid: string | null;
}

export interface NzTaxBundleRow {
  readonly xmlid: string;
  readonly name: NzTranslatedText;
  readonly sequence: number;
  readonly description: NzTranslatedText | null;
  readonly invoiceLabel: NzTranslatedText | null;
  /** Exact CSV decimal text. */
  readonly amount: string;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string;
  /** No CSV column: Odoo default false. */
  readonly includeBaseAmount: boolean;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly NzRepartitionBundleRow[];
}

interface NzRawBundle {
  readonly accounts: readonly NzAccountBundleRow[];
  readonly taxGroups: readonly NzTaxGroupBundleRow[];
  readonly fiscalPositions: readonly NzFiscalPositionBundleRow[];
  readonly taxes: readonly NzTaxBundleRow[];
  readonly tagNames: readonly string[];
}

const bundle = rawBundle as unknown as NzRawBundle;

export const NZ_ACCOUNTS: readonly NzAccountBundleRow[] = bundle.accounts;
export const NZ_TAX_GROUPS: readonly NzTaxGroupBundleRow[] = bundle.taxGroups;
export const NZ_FISCAL_POSITIONS: readonly NzFiscalPositionBundleRow[] = bundle.fiscalPositions;
export const NZ_TAXES: readonly NzTaxBundleRow[] = bundle.taxes;
/** Distinct tag names referenced by account.tax-nz.csv repartition lines. */
export const NZ_TAX_TAG_NAMES: readonly string[] = bundle.tagNames;
