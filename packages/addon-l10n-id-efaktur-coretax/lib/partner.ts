// Partner-side Coretax helpers.
// Source: odoo-old/addons/l10n_id_efaktur_coretax/models/res_partner.py:7-45
// and the buyer-document mapping in models/account_move.py:396-400.

/** `l10n_id_buyer_document_type` default (res_partner.py:10-14). */
export const DEFAULT_BUYER_DOCUMENT_TYPE = 'TIN';

/** `l10n_id_kode_transaksi` default on a partner (res_partner.py:17-22). */
export const DEFAULT_TRANSACTION_CODE = '04';

/** Buyer document type -> the value written in the XML (account_move.py:396-400). */
const BUYER_DOCUMENT_XML_MAP: Readonly<Record<string, string>> = {
  TIN: 'TIN',
  NIK: 'National ID',
  Passport: 'Passport',
  Other: 'Other ID',
};

/**
 * `l10n_id_buyer_document_type_mapping_to_xml.get(type, type)`
 * (account_move.py:396-400, :412): known types are translated, unknown ones
 * pass through, a missing type stays null.
 */
export function buyerDocumentToXml(documentType: string | null | undefined): string | null {
  if (!documentType) return null;
  return BUYER_DOCUMENT_XML_MAP[documentType] ?? documentType;
}

/**
 * `_l10n_id_efaktur_tku_branch` (res_partner.py:26-30): the ID_TKU additional
 * identifier, stripped, or '000000'. The caller reads the identifier.
 */
export function tkuBranch(tku: string | null | undefined): string {
  return (tku ?? '').trim() || '000000';
}

/** The partner fields `_compute_is_company` reads for an Indonesian contact. */
export interface PartnerCompanyInput {
  readonly countryCode: string | null | undefined;
  readonly vat: string | null | undefined;
  readonly tku: string | null | undefined;
  /** True when this partner is its own commercial partner (`commercial_partner_id == self`). */
  readonly isCommercialPartner: boolean;
}

/**
 * The Indonesian branch of `_compute_is_company` (res_partner.py:32-45):
 * a child contact with a non-zero TKU branch is a company, a commercial
 * partner is a company when its VAT starts with '0' or '10'. Returns null for
 * a non-Indonesian partner, where Odoo falls back to the base compute.
 */
export function computePartnerIsCompany(input: PartnerCompanyInput): boolean | null {
  if (input.countryCode !== 'ID') return null;
  const vat = input.vat ?? '';
  const tku = tkuBranch(input.tku);
  return (
    (!input.isCommercialPartner && tku !== '000000') ||
    (input.isCommercialPartner && (vat.startsWith('0') || vat.startsWith('10')))
  );
}
