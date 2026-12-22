// The VAT identifier line rendered by the DIN 5008 sale templates.
//
// Source: odoo-old/addons/l10n_din5008_sale/report/din5008_sale_templates.xml:66-69
// and report/din5008_sale_order_layout.xml:11-14,19-22 (Odoo 20). The markup
// stays in the caller: this decides whether the line renders and its label.

/** The label used when the fiscal country has no `vat_label`. */
export const DEFAULT_VAT_LABEL = 'Tax ID';

/** A labelled VAT line. */
export interface TaxIdentifierLine {
  readonly label: string;
  readonly value: string;
}

/**
 * The `div` under a partner address: it renders only when the partner has a
 * VAT, and its label is `account_fiscal_country_id.vat_label` or "Tax ID"
 * (din5008_sale_templates.xml:66-69, din5008_sale_order_layout.xml:11-14,
 * :19-22). `vatLabel` is the caller's fiscal-country label.
 */
export function taxIdentifierLine(
  vat: string | null | undefined,
  vatLabel: string | null | undefined,
): TaxIdentifierLine | null {
  if (!vat) {
    return null;
  }
  return { label: vatLabel || DEFAULT_VAT_LABEL, value: vat };
}
