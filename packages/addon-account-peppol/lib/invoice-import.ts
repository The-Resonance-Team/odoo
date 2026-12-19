// Pure ports of the Odoo 20 account_peppol incoming invoice decisions.
// Source: odoo-old/addons/account_peppol/models/account_edi_proxy_user.py
//   _get_type_code     :331-337
//   _peppol_import_invoice :339-420
// The XML parsing, the journal searches, the move creation and the attachment
// import are the caller's.

/** Type codes treated as self-billed invoices (account_edi_proxy_user.py:350-356). */
export const SELF_BILLING_TYPE_CODES: readonly string[] = ['389', '527', '261'];

/** _get_type_code (account_edi_proxy_user.py:331-337): the invoice or credit note type code. */
export function getTypeCode(
  invoiceTypeCode: string | null | undefined,
  creditNoteTypeCode: string | null | undefined,
): string | null {
  return invoiceTypeCode || creditNoteTypeCode || null;
}

/** The self-billed branch condition of _peppol_import_invoice (account_edi_proxy_user.py:356). */
export function isSelfBilledTypeCode(typeCode: string | null | undefined): boolean {
  return Boolean(typeCode && SELF_BILLING_TYPE_CODES.includes(typeCode));
}

export type PeppolImportJournalDecision =
  | {
      readonly moveType: 'in_invoice';
      readonly journalId: number;
      readonly selfBilled: false;
    }
  | {
      readonly moveType: 'out_invoice';
      readonly journalId: number;
      readonly selfBilled: true;
    }
  | null;

/**
 * The journal choice of _peppol_import_invoice (account_edi_proxy_user.py:357-382):
 * a regular document goes to the explicit or Peppol purchase journal as a
 * vendor bill; a self-billed one goes to the explicit journal, else the
 * self-billing sale journal, else the first sale journal, as a customer
 * invoice. No journal means no move.
 */
export function decidePeppolImportJournal(input: {
  readonly typeCode?: string | null;
  readonly explicitJournalId?: number | null;
  readonly purchaseJournalId?: number | null;
  readonly selfBillingSaleJournalId?: number | null;
  readonly firstSaleJournalId?: number | null;
}): PeppolImportJournalDecision {
  if (!isSelfBilledTypeCode(input.typeCode)) {
    const journalId = input.explicitJournalId ?? input.purchaseJournalId;
    if (!journalId) {
      return null;
    }
    return { moveType: 'in_invoice', journalId, selfBilled: false };
  }
  const journalId =
    input.explicitJournalId ?? input.selfBillingSaleJournalId ?? input.firstSaleJournalId;
  if (!journalId) {
    return null;
  }
  return { moveType: 'out_invoice', journalId, selfBilled: true };
}

/** The move values created by _peppol_import_invoice (account_edi_proxy_user.py:384-390). */
export function getImportedMoveValues(input: {
  readonly journalId: number;
  readonly moveType: 'in_invoice' | 'out_invoice';
  readonly peppolState: string;
  readonly uuid: string;
}): Record<string, unknown> {
  return {
    journal_id: input.journalId,
    move_type: input.moveType,
    peppol_move_state: input.peppolState,
    peppol_message_uuid: input.uuid,
  };
}

/** The failure message of _peppol_import_invoice (account_edi_proxy_user.py:398-402). */
export const PEPPOL_IMPORT_ERROR_MESSAGE =
  'There was an error while importing the bill, you can find attached the incoming XML';

/** The error-log message of _peppol_import_invoice (account_edi_proxy_user.py:408-416). */
export function getImportErrorMessage(input: {
  readonly proxyTypeLabel: string;
  readonly uuid: string;
  readonly error: string;
}): string {
  return (
    `Error importing ${input.proxyTypeLabel} document (UUID: ${input.uuid}):<br/>` + input.error
  );
}
