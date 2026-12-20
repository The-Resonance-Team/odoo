// Pure port of the Peru purchase document number formatting of l10n_pe.
//
// Source: odoo-old/addons/l10n_pe/models/account_move.py:38-67 and the base
// inverse addons/l10n_latam_invoice_document/models/account_move.py:119-133
// (Odoo 20 @ 67611077d3ee). The ORM write and the onchange trigger stay in
// the caller.

export interface PeDocumentNumberInput {
  readonly journalType: string | null;
  readonly documentType: {
    readonly code: string | null;
    /** `country_id.code` of the document type. */
    readonly countryCode: string | null;
    readonly docCodePrefix: string | null;
  } | null;
  readonly documentNumber: string | null;
  readonly name: string | null;
}

export interface PeFormattedDocumentNumber {
  /** The number Odoo writes back: `<series>-<8-digit sequence>`. */
  readonly documentNumber: string;
  /** `<doc_code_prefix> <documentNumber>`, the name Odoo synchronizes. */
  readonly expectedName: string;
  /** `rec.name != expected_name`: only then does Odoo write the name. */
  readonly nameChanged: boolean;
}

/**
 * The PE branch of `_inverse_l10n_latam_document_number` (account_move.py:47-67):
 * for a purchase document of type 01/03/07/08 from PE, the sequence after the
 * first '-' is zero-padded to 8 characters and the name is realigned. Returns
 * null when the record is not in `to_review`. The base `_format_document_number`
 * is the identity for PE document types, so it is not modelled.
 */
export function formatPePurchaseDocumentNumber(
  input: PeDocumentNumberInput,
): PeFormattedDocumentNumber | null {
  const type = input.documentType;
  if (
    input.journalType !== 'purchase' ||
    type === null ||
    !['01', '03', '07', '08'].includes(type.code ?? '') ||
    !input.documentNumber ||
    !input.documentNumber.includes('-') ||
    type.countryCode !== 'PE'
  ) {
    return null;
  }
  const parts = input.documentNumber.split('-');
  // Python `number[1].zfill(8)`: extra dashes are dropped, long values kept.
  const documentNumber = `${parts[0]}-${parts[1]!.padStart(8, '0')}`;
  // f"{prefix} {number}" renders an unset prefix as "False" in Python.
  const prefix = type.docCodePrefix ?? 'False';
  const expectedName = `${prefix} ${documentNumber}`;
  return { documentNumber, expectedName, nameChanged: input.name !== expectedName };
}
