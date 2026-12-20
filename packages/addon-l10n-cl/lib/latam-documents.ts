import {
  END_CONSUMER_DOCUMENT_CODES,
  PURCHASE_CODES_EXCLUDED_FOR_VAT_AFFECTED,
  SALE_CODES_EXCLUDED_FOR_VAT_AFFECTED,
  SII_VAT,
  VENDOR_DOCUMENT_CODE,
} from './document-types';

/** One Odoo domain leaf: (field, operator, value). */
export type ClDomainLeaf = readonly [
  field: string,
  operator: '=' | '!=' | 'in' | 'not in',
  value: string | readonly string[],
];

/** The move/partner/company values _get_l10n_latam_documents_domain reads. */
export interface ClDocumentsDomainInput {
  readonly companyFiscalCountryCode: string | null;
  readonly useDocuments: boolean;
  readonly journalType: string;
  readonly moveType: string;
  readonly companyPartnerTaxpayerType: string | null;
  readonly partnerTaxpayerType: string | null;
  readonly partnerVat: string | null;
  readonly partnerCountryCode: string | null;
}

/**
 * account_move.py:32-66 `_get_l10n_latam_documents_domain`. Returns the domain
 * leaves in Odoo's order, or null when Odoo delegates to the base module
 * (different fiscal country or no document use); the base domain is not
 * modelled.
 */
export function latamDocumentsDomain(
  input: ClDocumentsDomainInput,
): readonly ClDomainLeaf[] | null {
  const {
    companyFiscalCountryCode,
    useDocuments,
    journalType,
    moveType,
    companyPartnerTaxpayerType,
    partnerTaxpayerType,
    partnerVat,
    partnerCountryCode,
  } = input;
  if (companyFiscalCountryCode !== 'CL' || !useDocuments) return null;
  const country: ClDomainLeaf = ['country_id.code', '=', 'CL'];
  if (journalType === 'sale') {
    const domain: ClDomainLeaf[] = [country];
    if (moveType === 'in_invoice' || moveType === 'out_invoice') {
      domain.push(['internal_type', 'in', ['invoice', 'debit_note', 'invoice_in']]);
    } else if (moveType === 'in_refund' || moveType === 'out_refund') {
      domain.push(['internal_type', '=', 'credit_note']);
    }
    if (companyPartnerTaxpayerType === '1') {
      domain.push(['code', '!=', '71']);
    }
    return domain;
  }
  const domain: ClDomainLeaf[] = [
    country,
    moveType === 'in_refund'
      ? ['internal_type', '=', 'credit_note']
      : ['internal_type', 'in', ['invoice', 'debit_note', 'invoice_in']],
  ];
  if (partnerTaxpayerType === '1' && partnerVat !== SII_VAT) {
    domain.push(['code', 'not in', PURCHASE_CODES_EXCLUDED_FOR_VAT_AFFECTED]);
  } else if (partnerTaxpayerType === '1' && partnerVat === SII_VAT) {
    domain.push(['code', 'not in', SALE_CODES_EXCLUDED_FOR_VAT_AFFECTED]);
  } else if (partnerTaxpayerType === '2') {
    domain.push(['code', '=', '71']);
  } else if (partnerTaxpayerType === '3') {
    domain.push(['code', 'in', END_CONSUMER_DOCUMENT_CODES]);
  } else if (partnerCountryCode !== 'CL' || partnerTaxpayerType === '4') {
    domain.push(['code', '=', VENDOR_DOCUMENT_CODE]);
  } else {
    domain.push(['code', 'in', []]);
  }
  return domain;
}
