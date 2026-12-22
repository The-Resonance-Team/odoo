// FatturaPA line payload of the Declaration of Intent.
//
// Source: odoo-old/addons/l10n_it_edi_doi/data/invoice_it_template.xml:5-13.
// The QWeb template that emits the node is out of scope.

/** One `AltriDatiGestionali` node. */
export interface DoiInvoiceLinePayload {
  readonly tipoDato: 'INTENTO';
  readonly riferimentoTesto: string;
  readonly riferimentoData: string;
}

/**
 * The `AltriDatiGestionali` values added to a line linked to a declaration:
 * `INTENTO`, the declaration display name and its issue date rendered by
 * QWeb's `format_date` (locale formatting is the caller's).
 */
export function declarationLinePayload(
  declaration: { readonly displayName: string; readonly issueDate: string },
  formatDate: (date: string) => string,
): DoiInvoiceLinePayload {
  return {
    tipoDato: 'INTENTO',
    riferimentoTesto: declaration.displayName,
    riferimentoData: formatDate(declaration.issueDate),
  };
}
