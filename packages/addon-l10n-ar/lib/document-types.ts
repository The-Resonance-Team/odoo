/**
 * ARCA document-type behavior of l10n_ar
 * (models/l10n_latam_document_type.py and models/account_move.py).
 *
 * The document types themselves are l10n_latam master data; these are the
 * pure decisions l10n_ar takes for a document type or an invoice.
 */
import { L10nArError } from './errors';

/** One value of the `l10n_ar_letter` selection. */
export interface ArDocumentTypeLetter {
  readonly value: string;
  readonly label: string;
}

/** _get_l10n_ar_letters (models/l10n_latam_document_type.py:20-32). */
export const AR_DOCUMENT_TYPE_LETTERS: readonly ArDocumentTypeLetter[] = [
  { value: 'A', label: 'A' },
  { value: 'B', label: 'B' },
  { value: 'C', label: 'C' },
  { value: 'E', label: 'E' },
  { value: 'M', label: 'M' },
  { value: 'T', label: 'T' },
  { value: 'R', label: 'R' },
  { value: 'X', label: 'X' },
  { value: 'I', label: 'I' }, // used for mapping of imports
];

/**
 * _get_l10n_ar_codes_used_for_inv_and_ref (models/account_move.py:115-119):
 * document types that ARCA accepts both as an invoice and as a refund.
 */
export const AR_CODES_USED_FOR_INVOICE_AND_REFUND: readonly string[] = [
  '99',
  '186',
  '188',
  '189',
  '60',
];

export interface ArDocumentNumberInput {
  readonly documentNumber: string;
  /** The document type's ARCA code. */
  readonly code?: string | null;
  /** The document type's country code. */
  readonly countryCode?: string | null;
  /** The document type name, used in error messages. */
  readonly name?: string;
}

/**
 * _format_document_number (models/l10n_latam_document_type.py:34-82).
 *
 * Returns null when the document type is not Argentinean (the base module
 * owns it), false for an empty number, the number unchanged when the type
 * has no code or is an import dispatch (codes 66/67, exactly 16 characters),
 * and otherwise a validated `00001-00000001` string.
 */
export function formatArDocumentNumber(input: ArDocumentNumberInput): string | false | null {
  const { documentNumber, code, countryCode, name = '' } = input;
  if (countryCode !== 'AR') return null;
  if (!documentNumber) return false;
  if (!code) return documentNumber;
  if (code === '66' || code === '67') {
    if (documentNumber.length !== 16) {
      throw new L10nArError(
        'invalid_import_dispatch_number',
        `${documentNumber} is not a valid value for ${name}.\n` +
          'The number of import Dispatch must be 16 characters.',
      );
    }
    return documentNumber;
  }
  let failed = false;
  let formatted = documentNumber;
  const args = documentNumber.split('-');
  if (args.length !== 2) {
    failed = true;
  } else {
    const [pos = '', number = ''] = args;
    if (pos.length > 5 || !/^[0-9]+$/.test(pos)) {
      failed = true;
    } else if (number.length > 8 || !/^[0-9]+$/.test(number)) {
      failed = true;
    }
    // Python `{:>05s}`/`{:>08s}` zero-fill the string parts.
    formatted = `${pos.padStart(5, '0')}-${number.padStart(8, '0')}`;
  }
  if (failed) {
    throw new L10nArError(
      'invalid_document_number',
      `${formatted} is not a valid value for ${name}.\n` +
        'The document number must be entered with a dash (-) and a maximum of 5 characters ' +
        'for the first part and 8 for the second. The following are examples of valid numbers:\n' +
        '* 1-1\n* 0001-00000001\n* 00001-00000001',
    );
  }
  return formatted;
}

/** _l10n_ar_get_document_number_parts (models/account_move.py:15-21). */
export function documentNumberParts(
  documentNumber: string,
  documentTypeCode: string,
): { invoiceNumber: number; pointOfSale: number } {
  if (documentTypeCode === '66' || documentTypeCode === '67') {
    return { invoiceNumber: 0, pointOfSale: 0 };
  }
  const args = documentNumber.split('-');
  if (args.length !== 2) {
    throw new L10nArError(
      'invalid_document_number',
      `${documentNumber} is not a valid document number (expected POS-number).`,
    );
  }
  // Python int() rejects empty and non-numeric parts; Number() would not.
  const parse = (part: string): number => {
    if (!/^\s*[+-]?[0-9]+\s*$/.test(part)) {
      throw new L10nArError(
        'invalid_document_number',
        `${documentNumber} is not a valid document number (expected POS-number).`,
      );
    }
    return Number(part);
  };
  return { invoiceNumber: parse(args[1] as string), pointOfSale: parse(args[0] as string) };
}

/** _l10n_ar_is_refund_invoice (models/account_move.py:121-125). */
export function isArRefundInvoice(input: {
  readonly documentTypeCode: string | null | undefined;
  readonly moveType: string;
}): boolean {
  return (
    AR_CODES_USED_FOR_INVOICE_AND_REFUND.includes(input.documentTypeCode ?? '') &&
    ['in_refund', 'out_refund'].includes(input.moveType)
  );
}

/** _l10n_ar_is_transparency_document (models/account_move.py:558-561). */
export function isTransparencyDocument(documentTypeCode: string | null | undefined): boolean {
  return ['6', '7', '8'].includes(documentTypeCode ?? '');
}

/** _l10n_ar_include_vat (models/account_move.py:554-556): letters that show VAT. */
export function includeVat(letter: string | null | undefined): boolean {
  return ['B', 'C', 'X', 'R'].includes(letter ?? '');
}

/**
 * _is_manual_document_number (models/account_move.py:35-51). Returns null for a
 * non-AR invoice, where Odoo delegates to the base implementation.
 */
export function isManualDocumentNumber(input: {
  readonly countryCode: string | null | undefined;
  readonly useDocuments: boolean;
  readonly journalType: string;
  readonly isArPos: boolean;
}): boolean | null {
  if (input.countryCode !== 'AR') return null;
  return input.useDocuments && ['purchase', 'sale'].includes(input.journalType) && !input.isArPos;
}

/**
 * _get_formatted_sequence (models/account_move.py:284-286):
 * `{doc code prefix} {POS 5}-{number 8}`.
 */
export function formattedSequence(input: {
  readonly docCodePrefix: string;
  readonly posNumber: number;
  readonly number?: number;
}): string {
  return `${input.docCodePrefix} ${String(input.posNumber).padStart(5, '0')}-${String(input.number ?? 0).padStart(8, '0')}`;
}

/**
 * _get_starting_sequence (models/account_move.py:288-294): AR document
 * journals start from the document prefix and POS number; returns null when
 * the base module owns the sequence.
 */
export function startingSequence(input: {
  readonly useDocuments: boolean;
  readonly fiscalCountryCode: string | null | undefined;
  readonly hasDocumentType: boolean;
  readonly docCodePrefix: string;
  readonly posNumber: number;
}): string | null {
  if (input.useDocuments && input.fiscalCountryCode === 'AR' && input.hasDocumentType) {
    return formattedSequence(input);
  }
  return null;
}
