/**
 * A receipt anchor whose label `l10n_gcc_pos` replaces or duplicates.
 * Names follow the `name` attributes of the base receipt template
 * (`point_of_sale/receipt/pos_order_receipt.xml:31-83`) and of the GCC
 * inheritance (`l10n_gcc_pos/receipt/pos_order_receipt.xml:5-16,55-96`).
 */
export type GccReceiptLabelName =
  | 'served_by'
  | 'ticket'
  | 'subtotal'
  | 'rounding'
  | 'total'
  | 'discount'
  | 'change';

/** The base label and the bilingual label of one anchor. */
export interface GccReceiptLabel {
  /** Label rendered when the bilingual branch is off (base template text). */
  readonly base: string;
  /** Label rendered when `gcc_country` and dual-language are both on. */
  readonly bilingual: string;
}

/**
 * The two labels of every anchor, transcribed from
 * `l10n_gcc_pos/receipt/pos_order_receipt.xml:5-16,55-96` (bilingual) and the
 * base template `point_of_sale/receipt/pos_order_receipt.xml:31-83` (base).
 * The Arabic text is a literal in the XML, not a `_()` translation.
 */
export const GCC_RECEIPT_LABELS: Readonly<Record<GccReceiptLabelName, GccReceiptLabel>> = {
  served_by: { base: 'Served by:', bilingual: 'Served by / خدم بواسطة' },
  ticket: { base: 'Ticket', bilingual: 'Ticket / تذكرة' },
  subtotal: { base: 'Subtotal:', bilingual: 'Subtotal / الإجمالي الفرعي' },
  rounding: { base: 'Rounding:', bilingual: 'Rounding / التقريب' },
  total: { base: 'Total:', bilingual: 'Total / اﻹجمالي' },
  discount: { base: 'Discount:', bilingual: 'Discount / الخصومات' },
  change: { base: 'Change:', bilingual: 'Change / الباقي' },
};

/** The two receipt conditions that choose the bilingual label. */
export interface ReceiptLabelInput {
  readonly gccCountry: boolean;
  readonly dualLanguageReceipt: boolean;
}

/**
 * Mirror of the label conditions in
 * `l10n_gcc_pos/receipt/pos_order_receipt.xml`: the bilingual label replaces
 * the base one exactly when `conditions.get('gcc_country') and
 * conditions.get('l10n_gcc_dual_language_receipt')` (lines 6, 12, 57, 65, 73,
 * 81, 89), and the base label stays when `not gcc_country or not
 * dual_language` (lines 9, 15, 62, 70, 78, 86, 94). The surrounding markup and
 * CSS classes are out of scope.
 */
export function receiptLabel(name: GccReceiptLabelName, input: ReceiptLabelInput): string {
  const label = GCC_RECEIPT_LABELS[name];
  return input.gccCountry && input.dualLanguageReceipt ? label.bilingual : label.base;
}

/** Inputs of the inner title choice. */
export interface TaxInvoiceTitleInput {
  readonly dualLanguageReceipt: boolean;
  readonly showSimplifiedTitle: boolean;
  /** `order.user_id.partner_id.lang`; `'ar_001'` is Arabic (Saudi Arabia). */
  readonly partnerLang?: string | null;
}

/**
 * Mirror of the inner title conditionals of
 * `l10n_gcc_pos/receipt/pos_order_receipt.xml:22-49`, concatenated in the
 * order the spans render:
 *
 * - not simplified: dual language yields "Tax Invoice / الفاتورة الضريبية",
 *   otherwise the Arabic or English title by `partnerLang === 'ar_001'`;
 * - simplified: dual language yields
 *   "Simplified Tax Invoice / فاتورة ضريبية مبسطة", otherwise the Arabic or
 *   English simplified title by the same language check.
 */
export function taxInvoiceTitle(input: TaxInvoiceTitleInput): string {
  const arabic = input.partnerLang === 'ar_001';
  if (!input.showSimplifiedTitle) {
    if (input.dualLanguageReceipt) return 'Tax Invoice / الفاتورة الضريبية';
    return arabic ? 'الفاتورة الضريبية' : 'Tax Invoice';
  }
  if (input.dualLanguageReceipt) return 'Simplified Tax Invoice / فاتورة ضريبية مبسطة';
  return arabic ? 'فاتورة ضريبية مبسطة' : 'Simplified Tax Invoice';
}

/** Inputs of the receipt header title decision. */
export interface GccReceiptTitleInput extends TaxInvoiceTitleInput {
  readonly basicReceipt: boolean;
  /** `show_title`, set by other template inheritances (see the doc comment). */
  readonly showTitle: boolean;
}

/**
 * Mirror of the receipt header title block
 * (`l10n_gcc_pos/receipt/pos_order_receipt.xml:17-52`): the title renders
 * only when `l10n_gcc_dual_language_receipt and show_title and not
 * basic_receipt` (line 20), and {@link taxInvoiceTitle} then picks its text.
 *
 * The template itself sets `show_title` and `show_simplified_title` to
 * false first (lines 18-19), so the block only renders when another
 * inheritance sets them again; `l10n_sa_pos` sets both from SA conditions
 * (`l10n_sa_pos/receipt/pos_order_receipt.xml:10-17`). That cross-inheritance
 * ordering is not modelled; the caller supplies the final values.
 */
export function receiptHeaderTitle(input: GccReceiptTitleInput): string | null {
  if (!(input.dualLanguageReceipt && input.showTitle && !input.basicReceipt)) {
    return null;
  }
  return taxInvoiceTitle(input);
}
