// Pure port of l10n_ec's document-type behavior
// (addons/l10n_ec/models/account_move.py, addons/l10n_ec/models/l10n_latam_document_type.py).
//
// Recordset traversal, env.ref resolution, SQL composition and the ORM
// constraints are not ported: the caller passes the resolved document ids and
// the facts of the move it is deciding for.
import type { EcDomainTerm } from './domain';
import { invalidDocumentNumber } from './errors';

/**
 * ATS identification code to the document-type refs the SRI accepts
 * (account_move.py:6-127). Refs are bare xmlids in the l10n_ec module.
 */
export const EC_DOCUMENTS_MAPPING: Readonly<Record<string, readonly string[]>> = {
  '01': [
    'ec_dt_01',
    'ec_dt_02',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_08',
    'ec_dt_09',
    'ec_dt_11',
    'ec_dt_12',
    'ec_dt_16',
    'ec_dt_20',
    'ec_dt_21',
    'ec_dt_41',
    'ec_dt_42',
    'ec_dt_43',
    'ec_dt_45',
    'ec_dt_47',
    'ec_dt_48',
  ],
  '02': [
    'ec_dt_03',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_09',
    'ec_dt_19',
    'ec_dt_41',
    'ec_dt_294',
    'ec_dt_344',
  ],
  '03': [
    'ec_dt_03',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_09',
    'ec_dt_15',
    'ec_dt_19',
    'ec_dt_41',
    'ec_dt_45',
    'ec_dt_294',
    'ec_dt_344',
  ],
  '04': [
    'ec_dt_01',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_41',
    'ec_dt_44',
    'ec_dt_47',
    'ec_dt_48',
    'ec_dt_49',
    'ec_dt_50',
    'ec_dt_51',
    'ec_dt_52',
    'ec_dt_370',
    'ec_dt_371',
    'ec_dt_372',
    'ec_dt_373',
  ],
  '05': [
    'ec_dt_01',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_41',
    'ec_dt_44',
    'ec_dt_47',
    'ec_dt_48',
    'ec_dt_370',
    'ec_dt_371',
    'ec_dt_372',
    'ec_dt_373',
  ],
  '06': [
    'ec_dt_01',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_41',
    'ec_dt_44',
    'ec_dt_47',
    'ec_dt_48',
    'ec_dt_370',
    'ec_dt_371',
    'ec_dt_372',
    'ec_dt_373',
  ],
  '07': ['ec_dt_01', 'ec_dt_04', 'ec_dt_05'],
  '09': [
    'ec_dt_01',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_15',
    'ec_dt_16',
    'ec_dt_41',
    'ec_dt_47',
    'ec_dt_48',
  ],
  '20': [
    'ec_dt_01',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_15',
    'ec_dt_16',
    'ec_dt_41',
    'ec_dt_47',
    'ec_dt_48',
  ],
  '21': [
    'ec_dt_01',
    'ec_dt_04',
    'ec_dt_05',
    'ec_dt_15',
    'ec_dt_16',
    'ec_dt_41',
    'ec_dt_47',
    'ec_dt_48',
  ],
};

/**
 * _get_l10n_ec_documents_allowed (account_move.py:140-146): the mapping refs
 * that resolve, in order, as env.ref('l10n_ec.<ref>', False) would. `known`
 * decides which refs exist; the default keeps all of them.
 */
export function ecDocumentsAllowed(
  identificationCode: string | null | undefined,
  known: (ref: string) => boolean = () => true,
): readonly string[] {
  if (!identificationCode) return [];
  return (EC_DOCUMENTS_MAPPING[identificationCode] ?? []).filter(known);
}

export interface EcDocumentDomainFacts {
  readonly countryCode: string | null | undefined;
  readonly useDocuments: boolean;
  readonly debitOrigin: boolean;
  readonly moveType: string;
  /** ecAtsCode of the partner and move direction. */
  readonly atsCode: string | null;
  /** Resolved ids of ecDocumentsAllowed(atsCode). */
  readonly allowedDocumentIds: readonly number[];
}

/**
 * The terms _get_l10n_latam_documents_domain appends on top of the base
 * domain (account_move.py:148-158): debit-note origin or invoice type, then
 * the allowed documents. The base domain (internal_type in [...], country_id
 * = fiscal country) is the caller's.
 */
export function ecDocumentDomainTerms(facts: EcDocumentDomainFacts): readonly EcDomainTerm[] {
  if (facts.countryCode !== 'EC' || !facts.useDocuments) return [];
  const terms: EcDomainTerm[] = [];
  if (facts.debitOrigin) {
    terms.push(['internal_type', '=', 'debit_note']);
  } else if (facts.moveType === 'out_invoice' || facts.moveType === 'in_invoice') {
    terms.push(['internal_type', '=', 'invoice']);
  }
  terms.push(['id', 'in', facts.allowedDocumentIds]);
  return terms;
}

export interface EcDocumentNumberFacts {
  /** Country of the document type (base.ec for Ecuadorian types). */
  readonly countryCode: string | null | undefined;
  /** l10n_latam.document.type display name: '(code) name' when code is set. */
  readonly displayName: string;
  readonly checkFormat: boolean;
}

/**
 * _format_document_number (l10n_latam_document_type.py:22-40): non-EC types
 * pass through to the base no-op; EC types with l10n_ec_check_format remove
 * whitespace, match the 3-3-9 pattern at the start of the value and zero-fill
 * each group. Like Odoo's re.match, trailing text after the third group is
 * discarded. Anything else raises the UserError message.
 */
export function formatEcDocumentNumber(
  documentNumber: string | false | null | undefined,
  facts: EcDocumentNumberFacts,
): string | false {
  if (facts.countryCode !== 'EC') return documentNumber ?? false;
  if (!documentNumber) return false;
  if (!facts.checkFormat) return documentNumber;
  const compact = documentNumber.replace(/\s+/g, '');
  const match = /^(\d{1,3})-(\d{1,3})-(\d{1,9})/.exec(compact);
  if (!match) throw invalidDocumentNumber(facts.displayName);
  const groups = match.slice(1, 4) as string[];
  return groups.map((group, i) => group.padStart(i < 2 ? 3 : 9, '0')).join('-');
}

export interface EcSequenceFilterFacts {
  readonly countryCode: string | null | undefined;
  readonly useDocuments: boolean;
  /** internal_type of the move's document type. */
  readonly internalType: string | null | undefined;
  /** Ids of the EC document types with that internal type. */
  readonly documentTypeIds: readonly number[];
}

/**
 * The EC branch of _get_last_sequence_domain (account_move.py:179-189): when
 * Ecuadorian documents are in use, restrict the previous-sequence search to
 * document types of the same internal type. Returns null when no extra
 * condition applies (not EC, not using documents, or no matching type), which
 * Odoo expresses by leaving the SQL condition unchanged.
 */
export function ecSequenceDocumentTypeFilter(
  facts: EcSequenceFilterFacts,
): readonly number[] | null {
  if (facts.countryCode !== 'EC' || !facts.useDocuments) return null;
  if (!facts.internalType || facts.documentTypeIds.length === 0) return null;
  return facts.documentTypeIds;
}
