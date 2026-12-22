/**
 * Shared data types of the Comoros localization port.
 *
 * The Odoo source represents every row as an ORM record; here each row is a
 * plain readonly value with the fields the l10n_km data actually sets. Odoo's
 * `False` for an unset field is `null`, and a translated Char is the
 * en_US source plus the generic-locale translation keys the source provides.
 */

/**
 * A translated Char value. `en_US` is the source msgid; other keys are the
 * generic locales of `field@lang` columns (`fr` covers every `fr_*` language,
 * chart_template.py:1522-1537).
 */
export interface KmTranslatedText {
  readonly en_US: string;
  readonly fr?: string;
}

/** Target models of the chart-template defaults shipped by l10n_km. */
export type KmTemplateRefModel = 'account.account' | 'account.tax' | 'res.country';

/** One value of a chart-template default (a literal or an xmlid reference). */
export type KmTemplateDefaultValue =
  | { readonly kind: 'literal'; readonly value: string | boolean }
  | { readonly kind: 'text'; readonly value: KmTranslatedText }
  | { readonly kind: 'ref'; readonly model: KmTemplateRefModel; readonly xmlid: string };

/** A record's field-name to default-value mapping. */
export type KmTemplateFieldValues = Readonly<Record<string, KmTemplateDefaultValue>>;

/** Odoo `account.tax.repartition.line` selection values set by the km CSV. */
export type KmRepartitionType = 'base' | 'tax';
export type KmDocumentType = 'invoice' | 'refund';

/**
 * One `account.tax.repartition.line` of a tax CSV row group
 * (l10n_km/data/template/account.tax-km.csv:2-33). `factorPercent` and
 * `sequence` are the ORM defaults the CSV leaves unset
 * (account_tax.py:5220-5237); `accountXmlid` and `tagNames` are empty when the
 * cell is empty.
 */
export interface KmTaxRepartitionLine {
  readonly repartitionType: KmRepartitionType;
  readonly documentType: KmDocumentType;
  readonly accountXmlid: string | null;
  readonly tagNames: readonly string[];
  readonly factorPercent: number;
  readonly sequence: number;
}

/**
 * One `account.tax` record of l10n_km's CSV. `amountType` is `percent` even
 * where the CSV cell is empty, because that is the field default
 * (account_tax.py:67); `description` and `invoiceLabel` are null when unset.
 */
export interface KmTax {
  readonly xmlid: string;
  readonly name: KmTranslatedText;
  readonly description: KmTranslatedText | null;
  readonly invoiceLabel: KmTranslatedText | null;
  readonly amount: number;
  readonly amountType: 'percent';
  readonly typeTaxUse: 'sale' | 'purchase';
  readonly taxGroupXmlid: string;
  readonly fiscalPositionXmlids: readonly string[];
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly KmTaxRepartitionLine[];
}

/** One `account.tax.group` record of account.tax.group-km*.csv. */
export interface KmTaxGroup {
  readonly xmlid: string;
  readonly name: KmTranslatedText;
}

/**
 * One `account.fiscal.position` record of account.fiscal.position-km*.csv.
 * `vatRequired` is the ORM default when the CSV cell is empty.
 */
export interface KmFiscalPosition {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: KmTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  /** The CSV ref (base.km) or null for a position with no country. */
  readonly countryRef: string | null;
}
