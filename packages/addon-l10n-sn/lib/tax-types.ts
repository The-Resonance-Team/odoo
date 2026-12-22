import type { TranslatedText } from './text';

/**
 * One chart-template tax, transcribed from an `account.tax-*.csv` file.
 *
 * Odoo reads the file with `_parse_csv` (chart_template.py:1346-1398): a row
 * with an `id` starts a tax and the rows that follow with an empty `id` add to
 * its `repartition_line_ids`. Empty cells stay null here; the Odoo field
 * default applies at load time (`amount_type` defaults to `'percent'`,
 * account_tax.py:67; `factor_percent` has its own default).
 */
export interface SnTaxBundleRow {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly description: TranslatedText | null;
  readonly invoiceLabel: TranslatedText | null;
  /** Exact CSV decimal text (account.tax.amount is a float with digits (16, 4)). */
  readonly amount: string;
  /** Exact CSV text; null when the cell is empty (Odoo default `'percent'`). */
  readonly amountType: string | null;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly SnRepartitionBundleRow[];
}

/** One `account.tax.repartition.line` row of a tax. */
export interface SnRepartitionBundleRow {
  readonly repartitionType: string;
  readonly documentType: string;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
  /** Exact CSV text; null when empty (Odoo default 100.0). */
  readonly factorPercent: string | null;
}

/** One `account.tax.group` row. */
export interface SnTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: TranslatedText;
}

/** One `account.fiscal.position` row. */
export interface SnFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
}

/** Builds one repartition line, keeping the CSV's empty cells as null. */
export function repartition(
  repartitionType: string,
  documentType: string,
  accountXmlid: string | null,
  tagNames: readonly string[],
  factorPercent: string | null = null,
): SnRepartitionBundleRow {
  return { repartitionType, documentType, accountXmlid, tagNames, factorPercent };
}

/**
 * The four repartition lines every tax of this addon declares in
 * `l10n_sn/data/template/account.tax-*.csv`: base and tax, each once for
 * invoices and once for refunds, with the same account and tag on both
 * document types. The tax row of a 0% tax carries no account and no tag.
 */
export function vatRepartitions(
  accountXmlid: string | null,
  baseTag: string | null,
  taxTag: string | null,
): readonly SnRepartitionBundleRow[] {
  const tags = (tag: string | null): readonly string[] => (tag === null ? [] : [tag]);
  return [
    repartition('base', 'invoice', null, tags(baseTag)),
    repartition('tax', 'invoice', accountXmlid, tags(taxTag)),
    repartition('base', 'refund', null, tags(baseTag)),
    repartition('tax', 'refund', accountXmlid, tags(taxTag)),
  ];
}

/**
 * Builds a tax row with the CSV defaults: absent description, invoice label,
 * fiscal positions and original taxes are null or empty, never invented.
 */
export function tax(row: {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly amount: string;
  readonly amountType: string | null;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string;
  readonly repartitionLines: readonly SnRepartitionBundleRow[];
  readonly description?: TranslatedText;
  readonly invoiceLabel?: TranslatedText;
  readonly fiscalPositionXmlids?: readonly string[];
  readonly originalTaxXmlids?: readonly string[];
}): SnTaxBundleRow {
  return {
    ...row,
    description: row.description ?? null,
    invoiceLabel: row.invoiceLabel ?? null,
    fiscalPositionXmlids: row.fiscalPositionXmlids ?? [],
    originalTaxXmlids: row.originalTaxXmlids ?? [],
  };
}
