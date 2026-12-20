// Pure port of account.move._get_l10n_latam_documents_domain in l10n_pe.
//
// Source: odoo-old/addons/l10n_pe/models/account_move.py:15-36 and the base
// implementation addons/l10n_latam_invoice_document/models/account_move.py:208-220
// (Odoo 20 @ 67611077d3ee). Recordsets, env.ref and the many2many write stay
// in the caller: this returns the ANDed domain leaves with real numeric ids.

import type { PeDomainLeaf } from './domain';
import { peDocSubtypeGroup } from './document-types';

export interface PeDocumentDomainInput {
  readonly moveType: string;
  /** `debit_origin_id` presence: a debit note being created from a move. */
  readonly debitOriginId: number | null;
  /** `company_id.country_id.code` (the company's address country, not the fiscal one). */
  readonly companyCountryCode: string | null;
  /** `company_id.account_fiscal_country_id.id`, the base domain's country. */
  readonly companyFiscalCountryId: number;
  readonly l10nLatamUseDocuments: boolean;
  readonly journalType: string | null;
  /** Document type xmlid of `reversed_entry_id or debit_origin_id`, if any. */
  readonly originalDocumentTypeXmlid: string | null;
  /** `partner_id.l10n_pe_sunat_id_code`, computed by computePeSunatIdentification. */
  readonly partnerSunatIdCode: string | null;
  /** `l10n_pe.<xmlid>` to database id, for every document type the caller may reference. */
  readonly documentTypeIdByXmlid: Readonly<Record<string, number>>;
}

function baseInternalTypes(input: PeDocumentDomainInput): string[] {
  let internalTypes: string[] = [];
  if (input.moveType === 'out_refund' || input.moveType === 'in_refund') {
    internalTypes = ['credit_note'];
  } else if (input.moveType === 'out_invoice' || input.moveType === 'in_invoice') {
    internalTypes = ['invoice', 'debit_note'];
  }
  if (input.debitOriginId !== null) internalTypes = ['debit_note'];
  return [...internalTypes, 'all'];
}

function documentTypeIds(
  xmlids: readonly string[],
  mapping: Readonly<Record<string, number>>,
): number[] {
  return xmlids.map((xmlid) => {
    const id = mapping[xmlid];
    if (id === undefined) throw new Error(`unknown document type xmlid: ${xmlid}`);
    return id;
  });
}

/**
 * `_get_l10n_latam_documents_domain` (account_move.py:15-36): the base
 * domain is internal types plus the fiscal country; the PE leaves are added
 * only for a PE company address on a sale journal using LATAM documents.
 * PE document types are identified by module-local xmlid in
 * documentTypeIdByXmlid.
 */
export function peDocumentsDomain(input: PeDocumentDomainInput): PeDomainLeaf[] {
  const result: PeDomainLeaf[] = [
    ['internal_type', 'in', baseInternalTypes(input)],
    ['country_id', '=', input.companyFiscalCountryId],
  ];
  if (
    input.companyCountryCode !== 'PE' ||
    !input.l10nLatamUseDocuments ||
    input.journalType !== 'sale'
  ) {
    return result;
  }
  if (input.debitOriginId !== null) {
    result.push(['internal_type', '=', 'debit_note']);
  }
  const subtypeGroup = peDocSubtypeGroup(input.originalDocumentTypeXmlid);
  if (subtypeGroup) {
    result.push(['id', 'in', documentTypeIds(subtypeGroup, input.documentTypeIdByXmlid)]);
  }
  result.push(['code', 'in', ['01', '03', '07', '08', '20', '40']]);
  if (input.partnerSunatIdCode !== '6' && input.moveType === 'out_invoice') {
    result.push([
      'id',
      'in',
      documentTypeIds(
        ['document_type08b', 'document_type02', 'document_type07b'],
        input.documentTypeIdByXmlid,
      ),
    ]);
  }
  return result;
}
