// Unlink guards of the records the Declaration of Intent protects.
//
// Sources: models/account_tax.py:8-12, models/account_fiscal_position.py:10-14
// and models/declaration_of_intent.py:253-256. Odoo loops over the recordset
// and raises on the first protected record; each function decides one record.

/** The three `UserError` messages, verbatim. */
export const DOI_UNLINK_MESSAGES = {
  tax: 'You cannot delete the special tax for Declarations of Intent.',
  fiscalPosition: 'You cannot delete the special fiscal position for Declarations of Intent.',
  linked:
    'You cannot delete Declarations of Intents that are already used on at least one Invoice or Sales Order.',
} as const;

/** `_never_unlink_declaration_of_intent_tax` (account_tax.py:8-12). */
export function declarationTaxUnlinkError(
  taxId: number,
  companyDeclarationTaxId: number | null,
): string | null {
  return companyDeclarationTaxId !== null && taxId === companyDeclarationTaxId
    ? DOI_UNLINK_MESSAGES.tax
    : null;
}

/** `_never_unlink_declaration_of_intent_fiscal_position` (account_fiscal_position.py:10-14). */
export function declarationFiscalPositionUnlinkError(
  fiscalPositionId: number,
  companyDeclarationFiscalPositionId: number | null,
): string | null {
  return companyDeclarationFiscalPositionId !== null &&
    fiscalPositionId === companyDeclarationFiscalPositionId
    ? DOI_UNLINK_MESSAGES.fiscalPosition
    : null;
}

/** `_unlink_except_linked_to_document` (declaration_of_intent.py:253-256). */
export function declarationLinkedUnlinkError(
  invoiceCount: number,
  saleOrderCount: number,
): string | null {
  return invoiceCount > 0 || saleOrderCount > 0 ? DOI_UNLINK_MESSAGES.linked : null;
}
