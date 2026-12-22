/**
 * Shared data shapes for the Chad (`l10n_td`) deployment bundle.
 *
 * Every shape records values exactly as the Odoo 20 source declares them
 * (CSV cells and XML fields). ORM behavior (defaults, computes, constraints) is
 * only recorded where a doc comment says so; the ORM loading itself is out of
 * scope (docs/diff/l10n-td.md).
 */

/** A translatable Odoo text, keyed by Odoo language code. */
export interface TdTranslatedText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

/** One account.tax.repartition.line row of a tax (account.tax-td.csv). */
export interface TdRepartitionLine {
  /** `repartition_line_ids/repartition_type`: `base` or `tax`. */
  readonly repartitionType: 'base' | 'tax';
  /** `repartition_line_ids/document_type`: `invoice` or `refund`. */
  readonly documentType: 'invoice' | 'refund';
  /**
   * `repartition_line_ids/account_id`, an account xmlid of the SYSCOHADA
   * chart (`l10n_syscohada`), which this repo does not port.
   */
  readonly accountXmlid: string | null;
  /** `repartition_line_ids/tag_ids`, split on `,`. */
  readonly tagNames: readonly string[];
}

/** One account.tax row plus its continuation rows (account.tax-td.csv). */
export interface TdTax {
  readonly xmlid: string;
  readonly name: TdTranslatedText;
  readonly description: TdTranslatedText | null;
  /** Exact CSV decimal text. */
  readonly amount: string;
  /**
   * Effective value: the CSV leaves `amount_type` empty for the 0% taxes and
   * `account.tax.amount_type` defaults to `percent`
   * (account/models/account_tax.py:67).
   */
  readonly amountType: 'percent';
  readonly typeTaxUse: 'sale' | 'purchase';
  readonly taxGroupXmlid: string;
  readonly fiscalPositionXmlids: readonly string[];
  /** `original_tax_ids`, split on `,` (taxes replaced by a fiscal position). */
  readonly originalTaxXmlids: readonly string[];
  readonly repartitionLines: readonly TdRepartitionLine[];
}

/** One account.tax.group row (account.tax.group-td.csv). */
export interface TdTaxGroup {
  readonly xmlid: string;
  readonly name: TdTranslatedText;
}

/** One account.fiscal.position row (account.fiscal.position-td.csv). */
export interface TdFiscalPosition {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TdTranslatedText;
  /** `auto_apply` is a boolean in Odoo 20; the CSV cell `1` is true. */
  readonly autoApply: boolean;
  /** `vat_required`; false for both rows (empty CSV cell). */
  readonly vatRequired: boolean;
  /** `country_id` xmlid, or null when the CSV cell is empty. */
  readonly countryRef: string | null;
}

/** The company values one Chad chart template overlays on its parent chart. */
export interface TdCompanyDefaults {
  /** `account_fiscal_country_id`, an xmlid of `res.country`. */
  readonly accountFiscalCountryId: string;
  /** `account_sale_tax_id`, an xmlid of `account.tax`. */
  readonly accountSaleTaxId: string;
  /** `account_purchase_tax_id`, an xmlid of `account.tax`. */
  readonly accountPurchaseTaxId: string;
}

/** One Chad chart template's defaults as pure data. */
export interface TdChartTemplateDefaults {
  /** Odoo chart template code (`td` or `td_syscebnl`). */
  readonly template: string;
  readonly name: TdTranslatedText;
  /** Parent chart template code (the SYSCOHADA chart). */
  readonly parent: string;
  /** `code_digits`: account codes are padded to 6 digits. */
  readonly codeDigits: string;
  readonly company: TdCompanyDefaults;
}
