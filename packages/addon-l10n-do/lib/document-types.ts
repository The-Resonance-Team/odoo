// Pure port of the l10n_do fiscal document types and the e-CF document
// domain decision.
//
// Source: odoo-old/addons/l10n_do/data/l10n_latam_document_type_data.xml:4-46
// and odoo-old/addons/l10n_do/models/account_move.py:40-48 (Odoo 20 @
// 67611077d3ee). Recordsets, env.ref ids and the ORM domain evaluation stay
// out: the domain builder takes an id resolver from the caller.

/** A l10n_latam.document.type row loaded by l10n_do. */
export interface DoDocumentType {
  readonly xmlid: string;
  readonly sequence: number;
  readonly code: string;
  readonly name: string;
  /** The `name@es_419` translation. */
  readonly nameEs: string;
  readonly countryCode: string;
  readonly internalType: 'invoice' | 'debit_note' | 'credit_note';
  readonly active: boolean;
  readonly docCodePrefix: string;
}

/** The four e-CF types (data/l10n_latam_document_type_data.xml:4-46). */
export const DO_DOCUMENT_TYPES: readonly DoDocumentType[] = Object.freeze([
  {
    xmlid: 'ecf_31',
    sequence: 10,
    code: '31',
    name: 'Electronic Tax Credit Invoice',
    nameEs: 'Factura de Crédito Fiscal Electrónica',
    countryCode: 'DO',
    internalType: 'invoice',
    active: true,
    docCodePrefix: 'E31',
  },
  {
    xmlid: 'ecf_32',
    sequence: 10,
    code: '32',
    name: 'Electronic Consumer Invoice',
    nameEs: 'Factura de Consumo Electrónica',
    countryCode: 'DO',
    internalType: 'invoice',
    active: true,
    docCodePrefix: 'E32',
  },
  {
    xmlid: 'ecf_33',
    sequence: 10,
    code: '33',
    name: 'Electronic Debit Note',
    nameEs: 'Nota de Débito Electrónica',
    countryCode: 'DO',
    internalType: 'debit_note',
    active: true,
    docCodePrefix: 'E33',
  },
  {
    xmlid: 'ecf_34',
    sequence: 10,
    code: '34',
    name: 'Electronic Credit Note',
    nameEs: 'Nota de Crédito Electrónica',
    countryCode: 'DO',
    internalType: 'credit_note',
    active: true,
    docCodePrefix: 'E34',
  },
]);

/** The move values `_get_l10n_latam_documents_domain` reads (account_move.py:40-48). */
export interface DoDocumentMove {
  readonly countryCode: string | null;
  readonly useDocuments: boolean;
  readonly moveType: string;
  readonly debitOriginId: number | null;
  readonly partnerHasRnc: boolean;
}

/**
 * The document-type xmlids l10n_do allows, or null when it appends no filter.
 * For an out_invoice without a debit origin, a partner with an RNC may use
 * type 31 or 32, and one without it only type 32; every other move keeps the
 * base domain.
 */
export function allowedDocumentTypeXmlids(move: DoDocumentMove): readonly string[] | null {
  if (move.countryCode !== 'DO' || !move.useDocuments) return null;
  if (move.moveType !== 'out_invoice' || move.debitOriginId) return null;
  return move.partnerHasRnc ? ['ecf_31', 'ecf_32'] : ['ecf_32'];
}

/** A domain clause, as Odoo's list-of-tuples domains are shaped. */
export type DoDomainClause = readonly [field: string, operator: string, value: unknown];

/**
 * `_get_l10n_latam_documents_domain` (account_move.py:40-48): the base domain,
 * plus `('id', 'in', allowed)` when l10n_do restricts it. `resolveId` stands
 * for `self.env.ref('l10n_do.<xmlid>').id`; Odoo raises for a missing xmlid,
 * so a resolver that cannot find one must throw.
 */
export function l10nDoDocumentsDomain(
  baseDomain: readonly DoDomainClause[],
  move: DoDocumentMove,
  resolveId: (xmlid: string) => number,
): readonly DoDomainClause[] {
  const allowed = allowedDocumentTypeXmlids(move);
  if (allowed === null) return [...baseDomain];
  return [...baseDomain, ['id', 'in', allowed.map(resolveId)]];
}
