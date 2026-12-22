// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
//   _import_ubl_invoice_add_incoterm_values :498-508
//   _import_ubl_invoice_optional_fields     :510-513
//   _l10n_ae_import_document_values         :515-565
//
// The XML tree lookup is the caller's: it passes the values it found. Odoo
// writes ORM commands and logs to the chatter; here the writes are a plain
// object of field values and the logs are the English messages.

import { getAeTransactionTypeCodes } from './transaction-type';

export interface AeImportDocumentValuesInput {
  /** `./{*}UUID` (BTAE-07). */
  readonly documentUuid?: string | null;
  /** `./{*}ProfileExecutionID` (BTAE-02). */
  readonly transactionTypeCode?: string | null;
  /** `./{*}InvoiceTypeCode`. */
  readonly invoiceTypeCode?: string | null;
  /** `./{*}CreditNoteTypeCode`. */
  readonly creditNoteTypeCode?: string | null;
  /** `./{*}DiscrepancyResponse/{*}ResponseCode` (BTAE-03). */
  readonly creditNoteReasonCode?: string | null;
  /** The `l10n_ae_credit_note_reason` selection values. */
  readonly knownCreditNoteReasons: readonly string[];
  /** `./{*}BuyerCustomerParty/{*}Party/{*}PartyIdentification/{*}ID` (BTAE-01). */
  readonly beneficiaryId?: string | null;
  /** `./{*}SellerSupplierParty/{*}Party/{*}PartyIdentification/{*}ID` (BTAE-14). */
  readonly principalId?: string | null;
}

export interface AeImportDocumentValuesResult {
  readonly toWrite: {
    l10n_ae_uuid?: string;
    /** Odoo writes Command.set(ids) on l10n_ae_transaction_type_ids. */
    l10n_ae_transaction_type_codes?: string[];
    l10n_ae_invoice_type?: 'commercial';
    l10n_ae_credit_note_reason?: string;
    l10n_ae_beneficiary_id?: string;
    l10n_ae_principal_id?: string;
  };
  readonly logs: string[];
}

/**
 * _l10n_ae_import_document_values (account_edi_xml_pint_ae.py:515-565): keep
 * the UUID, decode an 8-flag transaction type string (an unsupported one is
 * logged and ignored), read 480/81 as a commercial invoice, keep a known
 * credit note reason (an unknown one is logged and ignored), and the
 * Beneficiary/Principal ids.
 */
export function importAeDocumentValues(
  input: AeImportDocumentValuesInput,
): AeImportDocumentValuesResult {
  const toWrite: AeImportDocumentValuesResult['toWrite'] = {};
  const logs: string[] = [];

  if (input.documentUuid) {
    toWrite.l10n_ae_uuid = input.documentUuid;
  }

  const transactionTypeCode = input.transactionTypeCode;
  if (transactionTypeCode && transactionTypeCode !== '00000000') {
    if (/^[01]{8}$/.test(transactionTypeCode)) {
      toWrite.l10n_ae_transaction_type_codes = getAeTransactionTypeCodes(transactionTypeCode);
    } else {
      logs.push(
        `The invoice transaction type code ${transactionTypeCode} is not supported and was ignored.`,
      );
    }
  }

  const typeCode = input.invoiceTypeCode || input.creditNoteTypeCode;
  if (typeCode === '480' || typeCode === '81') {
    toWrite.l10n_ae_invoice_type = 'commercial';
  }

  const reason = input.creditNoteReasonCode;
  if (reason) {
    if (input.knownCreditNoteReasons.includes(reason)) {
      toWrite.l10n_ae_credit_note_reason = reason;
    } else {
      logs.push(`The credit note reason code ${reason} is not supported and was ignored.`);
    }
  }

  if (input.beneficiaryId) {
    toWrite.l10n_ae_beneficiary_id = input.beneficiaryId;
  }
  if (input.principalId) {
    toWrite.l10n_ae_principal_id = input.principalId;
  }

  return { toWrite, logs };
}

/**
 * _import_ubl_invoice_add_incoterm_values override
 * (account_edi_xml_pint_ae.py:498-508): BTAE-22 also sits under
 * cac:Delivery/cac:DeliveryTerms/cbc:ID in AE files. The tree lookup is the
 * caller's; only non-empty ids are collected, as Odoo does.
 */
export function getAeIncotermCodes(
  deliveryTermsIds: readonly (string | null | undefined)[],
  existingCodes: Iterable<string> = [],
): Set<string> {
  const codes = new Set(existingCodes);
  for (const id of deliveryTermsIds) {
    if (id) {
      codes.add(id);
    }
  }
  return codes;
}
