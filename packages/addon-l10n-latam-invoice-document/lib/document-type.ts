import type { LatamDocumentType } from './types';

/**
 * `l10n_latam.document.type._format_document_number`
 * (l10n_latam_document_type.py:29-35): the base hook validates nothing and
 * returns the number unchanged. Localizations override it to validate and
 * format; the move helpers take the override as a callback.
 */
export function formatDocumentNumber(documentNumber: string): string {
  return documentNumber;
}

/**
 * `l10n_latam.document.type._compute_display_name`
 * (l10n_latam_document_type.py:37-43): the name prefixed with the code in
 * parentheses when a code is set, the plain name otherwise.
 */
export function documentTypeDisplayName(
  documentType: Pick<LatamDocumentType, 'name' | 'code'>,
): string {
  return documentType.code ? `(${documentType.code}) ${documentType.name}` : documentType.name;
}
