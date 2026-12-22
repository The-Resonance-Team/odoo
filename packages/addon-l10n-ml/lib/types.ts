/**
 * Shared value types of the Mali localization bundle.
 *
 * A translated text keeps only the languages the Odoo data actually provides:
 * `en_US` is the CSV's base column and `fr_FR` its `@fr` column. Odoo's
 * translation storage and fallback are not modelled.
 */
export interface MlTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** `account.tax.type_tax_use` values used by l10n_ml. */
export type MlTaxTypeUse = 'sale' | 'purchase';

/** `account.tax.repartition.line.repartition_type` values. */
export type MlRepartitionType = 'base' | 'tax';

/** `account.tax.repartition.line.document_type` values. */
export type MlDocumentType = 'invoice' | 'refund';

/** One `account.tax.group` template row. */
export interface MlTaxGroupBundleRow {
  readonly xmlid: string;
  readonly name: MlTranslatedText;
}

/**
 * One `account.fiscal.position` template row. `countryRef` and
 * `countryGroupRef` are Odoo xmlids, null when the CSV cell is empty.
 */
export interface MlFiscalPositionBundleRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MlTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryRef: string | null;
  readonly countryGroupRef: string | null;
}

/** One `account.tax.repartition.line` row of a tax. */
export interface MlRepartitionBundleRow {
  readonly repartitionType: MlRepartitionType;
  readonly documentType: MlDocumentType;
  /** `account.account` xmlid, null when the CSV cell is empty. */
  readonly accountXmlid: string | null;
  /** `account.account.tag` names, already split on the CSV `||` separator. */
  readonly tagNames: readonly string[];
  /** Odoo's default 100 when the CSV cell is empty. */
  readonly factorPercent: number;
}

/** One `account.tax` template row with its repartition lines. */
export interface MlTaxBundleRow {
  readonly xmlid: string;
  readonly name: MlTranslatedText;
  readonly description: MlTranslatedText | null;
  /** Raw CSV text of `invoice_label`: null when empty, otherwise verbatim. */
  readonly invoiceLabel: string | null;
  /** Exact CSV decimal text of `amount` (Odoo's Float parses it). */
  readonly amount: string;
  /** Raw CSV text of `amount_type`; the empty cell means Odoo's `percent` default. */
  readonly amountType: string;
  readonly typeTaxUse: MlTaxTypeUse;
  readonly taxGroupXmlid: string;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly MlRepartitionBundleRow[];
}
