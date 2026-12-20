/**
 * Latam document number formatting for Uruguay.
 * Source: addons/l10n_uy/models/l10n_latam_document_type.py:10-34.
 */
import { UyError } from './errors';

/** The document type values `_format_document_number` reads. */
export interface UyDocumentNumberType {
  readonly code: string | null;
  readonly name: string;
  readonly countryCode: string | null;
}

/**
 * `_format_document_number` (l10n_latam_document_type.py:13-34):
 *
 * - a non-UY document type delegates to the base implementation, which
 *   returns the number unchanged (l10n_latam_invoice_document
 *   l10n_latam_document_type.py:29-35), so an empty string stays empty;
 * - a UY empty number returns False (ported as null);
 * - code `0` returns the number untouched, without stripping;
 * - otherwise the number is stripped and must be `[A-Za-z]{1,2}` followed by
 *   1..7 digits anywhere after it (exactly one digit run). The result is the
 *   uppercased series plus the zero-padded 7-digit number.
 *
 * An invalid value raises the Odoo UserError text as a typed
 * `invalid_document_number` error.
 */
export function formatUyDocumentNumber(
  documentNumber: string,
  documentType: UyDocumentNumberType,
): string | null {
  if (documentType.countryCode !== 'UY') return documentNumber;
  if (!documentNumber) return null;
  if (documentType.code === '0') return documentNumber;

  const stripped = documentNumber.trim();
  const numberPart = stripped.match(/[0-9]+/g) ?? [];
  const seriePart = stripped.match(/^[A-Za-z]+/) ?? [];
  if (
    seriePart.length === 0 ||
    seriePart.length > 1 ||
    (seriePart[0] as string).length > 2 ||
    numberPart.length === 0 ||
    numberPart.length > 1 ||
    (numberPart[0] as string).length > 7
  ) {
    throw new UyError(
      'invalid_document_number',
      `${stripped} is not a valid value for ${documentType.name}.\n` +
        'The document number must be entered with a maximum of 2 letters for the first part ' +
        'and 7 numbers for the second. The following are examples of valid document numbers:\n' +
        '- XX0000001\n - YY0000123\n - A0000001',
    );
  }
  return (seriePart[0] as string).toUpperCase() + (numberPart[0] as string).padStart(7, '0');
}
