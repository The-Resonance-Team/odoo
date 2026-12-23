/**
 * `base.document.layout` footer of l10n_fr_account, following Odoo 20.
 * Source: odoo-old/addons/l10n_fr_account/models/base_document_layout.py:8-16.
 */

/**
 * `_default_report_footer` (:8-14): for a French company with a SIRET, the base
 * footer gets `<br/>SIRET: <siret>` appended (the translated msgid is
 * `SIRET: %s`). A non-French company or a missing SIRET keeps the base footer
 * unchanged.
 */
export function defaultReportFooter(input: {
  readonly baseFooter: string;
  readonly companyCountryCode: string | null | undefined;
  readonly siret: string | null | undefined;
}): string {
  if (input.companyCountryCode !== 'FR' || !input.siret) return input.baseFooter;
  return `${input.baseFooter}<br/>SIRET: ${input.siret}`;
}
