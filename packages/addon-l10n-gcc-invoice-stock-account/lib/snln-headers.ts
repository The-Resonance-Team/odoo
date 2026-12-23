/**
 * The SN/LN table of the invoice report, as extended by
 * `l10n_gcc_invoice_stock_account`.
 *
 * Odoo reference: the pinned `odoo-old` 20.0 checkout,
 * `addons/l10n_gcc_invoice_stock_account/views/report_invoice.xml:3-16`.
 */

/**
 * The three header cells of `invoice_snln_table`
 * (`stock_account/views/report_invoice.xml:8-14`), in document order.
 */
export type SnlnColumn = 'product' | 'quantity' | 'lot';

/** The languages the GCC report can append as a secondary header. */
export type SnlnLang = 'ar' | 'en';

/**
 * The two QWeb flags the inherited template tests. They are set by
 * `l10n_gcc_invoice/views/report_invoice.xml:7-8` (`display_in_ar`,
 * `display_in_en`) from the company's GCC country check, its dual-language
 * setting and the secondary language; at runtime they are mutually exclusive,
 * but each `t-if` is independent, so both are accepted here.
 */
export interface SnlnDisplay {
  readonly displayInAr: boolean;
  readonly displayInEn: boolean;
}

/**
 * One `<span>` appended inside a header cell, after a `<br/>`:
 * `<span t-if="display_in_ar" t-translation="off"><br/>المنتج</span>`.
 */
export interface SnlnHeaderExtra {
  /** The header cell the span is appended to. */
  readonly column: SnlnColumn;
  readonly lang: SnlnLang;
  /** The span text; the template renders a `<br/>` before it. */
  readonly text: string;
}

/** One header cell and the spans this addon appends to it. */
export interface SnlnHeaderCell {
  readonly column: SnlnColumn;
  readonly extras: readonly SnlnHeaderExtra[];
}

/** The header cells in document order. */
export const SNLN_COLUMNS: readonly SnlnColumn[] = ['product', 'quantity', 'lot'];

/**
 * The appended header texts, transcribed from
 * `l10n_gcc_invoice_stock_account/views/report_invoice.xml:5-6,9-10,13-14`.
 * They are literal XML text with `t-translation="off"`, not translated terms.
 */
export const SNLN_HEADER_LABELS: Readonly<Record<SnlnColumn, Readonly<Record<SnlnLang, string>>>> =
  {
    product: { ar: 'المنتج', en: 'Product' },
    quantity: { ar: 'الكمية', en: 'Quantity' },
    lot: { ar: 'الرقم التسلسلي/رقم الدفعة', en: 'SN/LN' },
  };

/** The template this addon defines (`report_invoice.xml:3`). */
export const SNLN_INVOICE_TEMPLATE = 'l10n_gcc_report_invoice_document_with_snln';

/** The template it inherits (`report_invoice.xml:3`). */
export const GCC_INVOICE_DOCUMENT_TEMPLATE = 'l10n_gcc_invoice.l10n_gcc_report_invoice_document';

/**
 * Mirror of the three xpath specifications of
 * `l10n_gcc_invoice_stock_account/views/report_invoice.xml:4-15`: each
 * matching `<th>` receives the Arabic span when `display_in_ar`, then the
 * English span when `display_in_en`, in that template order. Every span is
 * preceded by `<br/>`; the markup is out of scope and only the payload is
 * returned.
 *
 * `locate_node` (`odoo/tools/template_inheritance.py:71-106`) applies an
 * xpath spec to the first match only, so
 * `//table[@name='invoice_snln_table']//th` is the product header,
 * `//th[2]` quantity and `//th[3]` SN/LN.
 */
export function snlnHeaderExtras(
  column: SnlnColumn,
  display: SnlnDisplay,
): readonly SnlnHeaderExtra[] {
  const extras: SnlnHeaderExtra[] = [];
  if (display.displayInAr) {
    extras.push({ column, lang: 'ar', text: SNLN_HEADER_LABELS[column].ar });
  }
  if (display.displayInEn) {
    extras.push({ column, lang: 'en', text: SNLN_HEADER_LABELS[column].en });
  }
  return extras;
}

/**
 * The whole header payload: one cell per column in document order, each with
 * the spans {@link snlnHeaderExtras} mirrors from the template.
 */
export function snlnHeader(display: SnlnDisplay): readonly SnlnHeaderCell[] {
  return SNLN_COLUMNS.map((column) => ({ column, extras: snlnHeaderExtras(column, display) }));
}
