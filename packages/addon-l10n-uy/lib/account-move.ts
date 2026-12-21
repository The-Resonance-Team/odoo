/**
 * account.move Uruguayan document decisions.
 * Source: addons/l10n_uy/models/account_move.py.
 */

/**
 * Document families used to suggest the matching credit/debit note
 * (account_move.py:7-14). A reversal or debit note only offers documents of
 * the same family as its origin.
 */
export const UY_DOC_SUBTYPES: readonly (readonly string[])[] = [
  ['0'], // not electronic
  ['101', '102', '103', '201', '202', '203'], // e-ticket
  ['111', '112', '113', '211', '212', '213'], // e-invoice
  ['121', '122', '123', '221', '222', '223'], // e-inv-expo
  ['151', '152', '153', '251', '252', '253'], // e-boleta (not implemented yet)
];

/** The document family of a code, or null when no family lists it. */
export function uyDocumentSubtypeCodes(code: string): readonly string[] | null {
  return UY_DOC_SUBTYPES.find((family) => family.includes(code)) ?? null;
}

/**
 * `_l10n_uy_get_formatted_sequence` (account_move.py:27-29):
 * `"%s A%07d" % (doc_code_prefix, number)`.
 */
export function uyFormattedSequence(docCodePrefix: string, number = 0): string {
  return `${docCodePrefix} A${String(number).padStart(7, '0')}`;
}

/** What `_get_starting_sequence` reads (account_move.py:19-25). */
export interface UyStartingSequenceValues {
  readonly useDocuments: boolean;
  readonly fiscalCountryCode: string | null;
  /** null when no document type is selected; '' is a real empty prefix. */
  readonly documentCodePrefix: string | null;
}

/**
 * `_get_starting_sequence` (account_move.py:19-25): with documents, a
 * Uruguayan fiscal country and a document type, the UY formatted sequence
 * (number 0); otherwise null, meaning the super implementation decides.
 */
export function uyStartingSequence(values: UyStartingSequenceValues): string | null {
  if (
    !values.useDocuments ||
    values.fiscalCountryCode !== 'UY' ||
    values.documentCodePrefix === null
  ) {
    return null;
  }
  return uyFormattedSequence(values.documentCodePrefix);
}

/** One latam document type as the domain filters it. */
export interface UyDocumentTypeDomainRow {
  readonly code: string;
  readonly internalType: string | null;
  readonly countryId: number;
}

/** One Odoo domain term produced by the UY document domain. */
export type UyDomainTerm =
  | readonly ['internal_type', 'in', readonly string[]]
  | readonly ['country_id', '=', number]
  | readonly ['code', 'in', readonly string[]];

/** What `_get_l10n_latam_documents_domain` reads (account_move.py:34-48). */
export interface UyDocumentsDomainValues {
  readonly moveType: string;
  readonly debitOrigin: boolean;
  readonly documentTypes: readonly UyDocumentTypeDomainRow[];
  readonly companyFiscalCountryId: number;
  /** account.move.country_code, i.e. the company fiscal country code. */
  readonly moveCountryCode: string | null;
  /** The reversed or debit-origin move's document type code, if any. */
  readonly originalDocumentTypeCode: string | null;
}

/** Internal types the base domain selects for a move type. */
function baseInternalTypes(moveType: string, debitOrigin: boolean): string[] {
  let internalTypes: string[] = [];
  if (moveType === 'out_refund' || moveType === 'in_refund') {
    internalTypes = ['credit_note'];
  } else if (moveType === 'out_invoice' || moveType === 'in_invoice') {
    internalTypes = ['invoice', 'debit_note'];
  }
  if (debitOrigin) internalTypes = ['debit_note'];
  return [...internalTypes, 'all'];
}

/**
 * `_get_l10n_latam_documents_domain` (account_move.py:34-48), without the ORM
 * search: the base domain is internal types plus the company fiscal country
 * (l10n_latam_invoice_document account_move.py:189-200); for a Uruguayan move
 * whose origin has a document family, the code filter is the intersection of
 * the available codes with that family. Odoo builds the intersection as a
 * Python set, so its tuple order is unspecified; this port keeps the family
 * order (the filter is order-insensitive).
 */
export function uyDocumentsDomain(values: UyDocumentsDomainValues): readonly UyDomainTerm[] {
  const internalTypes = baseInternalTypes(values.moveType, values.debitOrigin);
  const domain: UyDomainTerm[] = [
    ['internal_type', 'in', internalTypes],
    ['country_id', '=', values.companyFiscalCountryId],
  ];
  if (values.moveCountryCode !== 'UY' || values.originalDocumentTypeCode === null) return domain;
  const family = uyDocumentSubtypeCodes(values.originalDocumentTypeCode);
  if (!family) return domain;
  const availableCodes = new Set(
    values.documentTypes
      .filter(
        (row) =>
          row.countryId === values.companyFiscalCountryId &&
          row.internalType !== null &&
          internalTypes.includes(row.internalType),
      )
      .map((row) => row.code),
  );
  const allowedCodes = family.filter((code) => availableCodes.has(code));
  return [...domain, ['code', 'in', allowedCodes]];
}
