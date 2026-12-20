/**
 * Plain-value shapes of the Dutch chart data.
 *
 * These are data records parsed from the pinned Odoo 20 l10n_nl files, not
 * ORM models: no ids, no recordsets and no database. Keys are the Odoo
 * chart-template keys (the CSV `id` column), exactly as template_nl.py
 * references them.
 */

/** A translated text keyed by Odoo's language suffix; en_US is the source value. */
export interface NlTranslatedText {
  readonly en_US?: string;
  readonly nl?: string;
  readonly de?: string;
}

/** Where a generated bundle came from. */
export interface NlProvenance {
  readonly module: string;
  readonly template: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

/** One account.account template row. */
export interface NlAccountBundleRow {
  /** Chart-template key (the CSV `id`), e.g. '3001'. */
  readonly key: string;
  readonly name: NlTranslatedText;
  readonly code: string | null;
  readonly accountType: string;
  /** Account tag xmlids as written in the CSV, e.g. 'l10n_nl.account_tag_4'. */
  readonly tagXmlids: readonly string[];
  readonly reconcile: boolean | null;
  readonly nonTrade: boolean | null;
}

/** One account.account.tag record from data/account_account_tag.xml. */
export interface NlAccountTagBundleRow {
  readonly xmlid: string;
  readonly name: NlTranslatedText;
  readonly applicability: string;
  readonly countryCode: string;
  readonly active: boolean;
}

/** One account.tax.group template row. */
export interface NlTaxGroupBundleRow {
  readonly key: string;
  readonly name: NlTranslatedText;
  readonly countryCode: string;
}

/** One account.fiscal.position account mapping (account_src_id -> account_dest_id). */
export interface NlFiscalPositionAccountMapping {
  readonly srcKey: string;
  readonly destKey: string;
}

/** One account.fiscal.position template row. */
export interface NlFiscalPositionBundleRow {
  readonly key: string;
  readonly sequence: number;
  readonly name: NlTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** Country template key, empty in the NL data. */
  readonly countryKey: string | null;
  /** Country-group xmlid as written in the CSV, e.g. 'l10n_nl.mainland_nl'. */
  readonly countryGroupXmlid: string | null;
  readonly accountMappings: readonly NlFiscalPositionAccountMapping[];
}

/** One tax repartition line. */
export interface NlRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly tagNames: readonly string[];
  readonly accountKey: string | null;
  readonly factorPercent: string;
  /**
   * Odoo's _compute_use_in_tax_closing (account_tax.py:5256-5262): a tax
   * repartition line with an account whose internal group is neither income
   * nor expense.
   */
  readonly useInTaxClosing: boolean;
}

/** One account.tax template row with its repartition lines. */
export interface NlTaxBundleRow {
  readonly key: string;
  readonly sequence: number | null;
  readonly name: NlTranslatedText;
  readonly description: NlTranslatedText;
  readonly invoiceLabel: NlTranslatedText;
  readonly amount: string | null;
  readonly amountType: string;
  readonly typeTaxUse: string;
  readonly taxGroupKey: string | null;
  readonly fiscalPositionKeys: readonly string[];
  readonly originalTaxKeys: readonly string[];
  readonly invoiceLegalNotes: string | null;
  readonly ublCiiTaxCategoryCode: string | null;
  readonly ublCiiTaxExemptionReasonCode: string | null;
  readonly repartitionLines: readonly NlRepartitionBundleRow[];
}

/** The l10n_nl.mainland_nl country group (data/res_country_group.xml). */
export interface NlCountryGroupBundleRow {
  readonly key: string;
  readonly name: string;
  readonly code: string;
  readonly countryXmlids: readonly string[];
  readonly excludeStateXmlids: readonly string[];
}

/** Pinned counts of the chart bundle, asserted by the generator. */
export interface NlChartCounts {
  readonly accountRows: number;
  readonly accountTags: number;
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly taxTagNames: number;
  readonly fiscalPositionTaxLinks: number;
  readonly fiscalPositionAccountMappings: number;
}
