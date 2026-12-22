/**
 * Shared row types for the Togo localization bundle.
 *
 * The shapes mirror the Odoo models read by l10n_tg's chart template
 * (account.chart.template in odoo-old/addons/account/models/chart_template.py):
 * a value absent from a CSV cell is kept as null so the Odoo field default
 * stays visible instead of being silently baked in.
 */

/** A translated Odoo text, keyed by Odoo language code (CSV `field@lang`). */
export interface TgTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** One account.tax.group row (account.tax.group-*.csv). */
export interface TgTaxGroupRow {
  readonly xmlid: string;
  readonly name: TgTranslatedText;
}

/** One account.tax.repartition.line row of a tax template. */
export interface TgTaxRepartitionRow {
  /** `repartition_type`: base or tax. */
  readonly repartitionType: string;
  /** `document_type`: invoice or refund. */
  readonly documentType: string;
  /** `tag_ids` names, split on ',' like chart_template.py:1337-1344. */
  readonly tagNames: readonly string[];
  /** `account_id` template xmlid, resolved against the parent chart. */
  readonly accountXmlid: string | null;
  /** Exact CSV decimal text; null means Odoo's default 100 applies. */
  readonly factorPercent: string | null;
}

/** One account.tax row, with its repartition lines in CSV order. */
export interface TgTaxRow {
  readonly xmlid: string;
  readonly name: TgTranslatedText;
  readonly description: TgTranslatedText | null;
  readonly active: boolean;
  readonly invoiceLabel: TgTranslatedText | null;
  /** Exact CSV decimal text; null means Odoo's default 0.0 applies. */
  readonly amount: string | null;
  /** null means Odoo's default 'percent' applies. */
  readonly amountType: string | null;
  readonly typeTaxUse: string;
  readonly taxGroupXmlid: string | null;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly TgTaxRepartitionRow[];
}

/** One account.fiscal.position row (account.fiscal.position-*.csv). */
export interface TgFiscalPositionRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: string;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
}
