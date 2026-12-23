// The VAT identifier line of the DIN 5008 stock address block.
//
// Source: odoo-old/addons/l10n_din5008_stock/report/din5008_stock_templates.xml:27-30
// (Odoo 20). The markup stays in the caller: this decides whether the line
// renders and its label.

/** The label used when the fiscal country has no `vat_label` (:29). */
export const DEFAULT_VAT_LABEL = 'Tax ID';

/** A labelled VAT line. */
export interface TaxIdentifierLine {
  readonly label: string;
  readonly value: string;
}

/**
 * The `div` under the beneficiary address (:27-30). It renders only when
 * `o.partner_id.vat` is set (:27). The label condition reads the partner's
 * company (`o.partner_id.company_id.account_fiscal_country_id.vat_label`, :28)
 * but the rendered label reads the report company
 * (`o.company_id.account_fiscal_country_id.vat_label`, :28), falling back to
 * "Tax ID" (:29). Both labels are caller inputs because the company records are
 * not modelled here; when they disagree, the source's asymmetry is preserved.
 */
export function taxIdentifierLine(
  vat: string | null | undefined,
  partnerCompanyVatLabel: string | null | undefined,
  companyVatLabel: string | null | undefined,
): TaxIdentifierLine | null {
  if (!vat) {
    return null;
  }
  const label = partnerCompanyVatLabel ? (companyVatLabel ?? '') : DEFAULT_VAT_LABEL;
  return { label, value: vat };
}
