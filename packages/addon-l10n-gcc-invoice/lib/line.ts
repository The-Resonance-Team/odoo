/**
 * The monetary fields of an `account.move.line` the GCC helpers read.
 * `priceTotal` is `price_total` (tax included) and `priceSubtotal` is
 * `price_subtotal` (tax excluded).
 */
export interface GccAmountLine {
  readonly priceTotal: number;
  readonly priceSubtotal: number;
}

/** The GCC tax amount Odoo exposes as `l10n_gcc_invoice_tax_amount`. */
export interface GccTaxAmount {
  readonly l10nGccInvoiceTaxAmount: number;
}

/**
 * `account.move.line._compute_tax_amount`
 * (`odoo-old/addons/l10n_gcc_invoice/models/account_move.py:47-50`):
 * `price_total - price_subtotal`.
 */
export function gccTaxAmount(line: GccAmountLine): number {
  return line.priceTotal - line.priceSubtotal;
}

/**
 * The `l10n_gcc_invoice_tax_amount` compute for one line
 * (`odoo-old/addons/l10n_gcc_invoice/models/account_move.py:44,47-50`): the
 * tax amount is added to the line, every other field is preserved.
 */
export function withGccTaxAmount<T extends GccAmountLine>(line: T): T & GccTaxAmount {
  return { ...line, l10nGccInvoiceTaxAmount: gccTaxAmount(line) };
}

/**
 * `account.move.line._get_child_lines`
 * (`odoo-old/addons/l10n_gcc_invoice/models/account_move.py:62-70`): every
 * child-line dict gets `l10n_gcc_invoice_tax_amount = price_total -
 * price_subtotal`. The `account` super method that builds the dicts is out of
 * scope; its rows are the input.
 */
export function withGccTaxAmounts<T extends GccAmountLine>(
  lines: readonly T[],
): Array<T & GccTaxAmount> {
  return lines.map(withGccTaxAmount);
}

/**
 * `account.move.line._l10n_gcc_get_section_total`
 * (`odoo-old/addons/l10n_gcc_invoice/models/account_move.py:72-74`): the sum
 * of `price_total` over the section lines. `_get_section_lines` membership is
 * the caller's input.
 */
export function gccSectionTotal(lines: readonly GccAmountLine[]): number {
  return lines.reduce((total, line) => total + line.priceTotal, 0);
}

/**
 * `account.move.line._l10n_gcc_get_section_tax_amount`
 * (`odoo-old/addons/l10n_gcc_invoice/models/account_move.py:76-78`): the sum
 * of the computed tax amounts over the section lines.
 */
export function gccSectionTaxAmount(lines: readonly GccAmountLine[]): number {
  return lines.reduce((total, line) => total + gccTaxAmount(line), 0);
}

/** The product display names the line-name compute compares. */
export interface GccProductNames {
  /** `product_id.display_name` under `ar_001`. */
  readonly ar: string;
  /** `product_id.display_name` under `en_US`. */
  readonly en: string;
  /** `product_id.display_name` under the invoice partner's `lang`. */
  readonly partnerLang: string;
}

/** The `account.move.line` values the line-name compute reads. */
export interface GccLineNameInput {
  /** `name`, the line label. */
  readonly name: string;
  /** `product_id`, or `null` for a line without a product. */
  readonly product: GccProductNames | null;
}

/**
 * `account.move.line._compute_l10n_gcc_line_name`
 * (`odoo-old/addons/l10n_gcc_invoice/models/account_move.py:52-60`): when the
 * line has a product and its label equals the product display name in Arabic
 * or English, use the product display name in the invoice partner's language;
 * otherwise keep the label.
 */
export function gccLineName({ name, product }: GccLineNameInput): string {
  if (product && (name === product.ar || name === product.en)) {
    return product.partnerLang;
  }
  return name;
}
