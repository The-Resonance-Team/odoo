import {
  EXPORT_DOCUMENT_CODES,
  FEE_DOCUMENT_CODES,
  FOREIGN_CONSUMER_RECEIPT_CODES,
  SII_VAT,
  TAXPAYER_EXEMPT_DOCUMENT_CODES,
  VENDOR_DOCUMENT_CODE,
} from './document-types';

/** Stable identifiers of the account_move.py post/constraint errors. */
export type ClDocumentCheckCode =
  | 'customer_taxpayer_required'
  | 'foreign_customer_document_type'
  | 'din_only_for_tgr'
  | 'supplier_taxpayer_required'
  | 'supplier_taxpayer_type'
  | 'supplier_not_entitled_fees'
  | 'supplier_not_entitled_imports'
  | 'foreign_supplier_needs_documentless_journal';

export interface ClDocumentCheck {
  readonly code: ClDocumentCheckCode;
  /** Odoo's exact English message. */
  readonly message: string;
}

/** The account.move values _check_document_types_post reads. */
export interface ClPostCheckInput {
  readonly companyFiscalCountryCode: string | null;
  readonly journalType: string;
  readonly useDocuments: boolean;
  readonly partnerTaxpayerType: string | null;
  readonly partnerVat: string | null;
  readonly partnerCountryCode: string | null;
  readonly documentTypeCode: string | null;
  /** `'l10n_cl_reference_ids' in move._fields` (the l10n_cl_edi field). */
  readonly hasReferenceIds: boolean;
  readonly referenceDocTypeCodes: readonly string[];
}

/**
 * account_move.py:68-112 `_check_document_types_post` for one move. Returns
 * the first error Odoo would raise, or null. Only CL fiscal companies with a
 * sale or purchase journal are checked; the reference-ids exemption keeps a
 * foreign supplier credit note with a code-46 reference valid.
 */
export function documentTypePostError(input: ClPostCheckInput): ClDocumentCheck | null {
  if (input.companyFiscalCountryCode !== 'CL') return null;
  if (input.journalType !== 'sale' && input.journalType !== 'purchase') return null;
  const taxpayer = input.partnerTaxpayerType;
  const vat = input.partnerVat;
  const country = input.partnerCountryCode;
  const code = input.documentTypeCode;

  if (
    input.journalType === 'purchase' &&
    taxpayer === '4' &&
    country !== 'CL' &&
    code === '61' &&
    input.hasReferenceIds &&
    input.referenceDocTypeCodes.includes(VENDOR_DOCUMENT_CODE)
  ) {
    return null;
  }
  if (!taxpayer || !vat) {
    if (country === 'CL' && code && !TAXPAYER_EXEMPT_DOCUMENT_CODES.includes(code)) {
      return {
        code: 'customer_taxpayer_required',
        message:
          'Tax payer type and vat number are mandatory for this type of document. Please set the current tax payer type of this customer',
      };
    }
  }
  if (input.journalType === 'sale' && input.useDocuments && country !== 'CL') {
    const exportCustomer = taxpayer === '4' && EXPORT_DOCUMENT_CODES.includes(code ?? '');
    const endConsumer = taxpayer === '3' && FOREIGN_CONSUMER_RECEIPT_CODES.includes(code ?? '');
    if (!exportCustomer && !endConsumer) {
      return {
        code: 'foreign_customer_document_type',
        message:
          'Document types for foreign customers must be export type (codes 110, 111 or 112) or you should define the customer as an end consumer and use receipts (codes 39 or 41)',
      };
    }
  }
  if (input.journalType === 'purchase' && input.useDocuments) {
    if (vat !== SII_VAT && code === '914') {
      return {
        code: 'din_only_for_tgr',
        message:
          'The DIN document is intended to be used only with RUT 60805000-0 (Tesorería General de La República)',
      };
    }
    if (!taxpayer || !vat) {
      if (country === 'CL' && !TAXPAYER_EXEMPT_DOCUMENT_CODES.includes(code ?? '')) {
        return {
          code: 'supplier_taxpayer_required',
          message:
            'Tax payer type and vat number are mandatory for this type of document. Please set the current tax payer type of this supplier',
        };
      }
    }
    if (taxpayer === '2' && !FEE_DOCUMENT_CODES.includes(code ?? '')) {
      return {
        code: 'supplier_taxpayer_type',
        message:
          'The tax payer type of this supplier is incorrect for the selected type of document.',
      };
    }
    if (taxpayer === '1' || taxpayer === '3') {
      if (code === '70' || code === '71') {
        return {
          code: 'supplier_not_entitled_fees',
          message: 'The tax payer type of this supplier is not entitled to deliver fees documents',
        };
      }
      if (code === '110' || code === '111' || code === '112') {
        return {
          code: 'supplier_not_entitled_imports',
          message:
            'The tax payer type of this supplier is not entitled to deliver imports documents',
        };
      }
    }
    if ((taxpayer === '4' || country !== 'CL') && code !== VENDOR_DOCUMENT_CODE) {
      return {
        code: 'foreign_supplier_needs_documentless_journal',
        message: 'You need a journal without the use of documents for foreign suppliers',
      };
    }
  }
  return null;
}

export interface ClDocumentNumberInput {
  readonly companyCountryCode: string | null;
  readonly useDocuments: boolean;
  readonly documentNumber: string | null;
}

/**
 * account_move.py:19-29 `_check_l10n_latam_document_number_is_numeric` for one
 * move: the DTE folio must be digits only in a CL company that uses documents.
 */
export function documentNumberNumericError(input: ClDocumentNumberInput): string | null {
  if (input.companyCountryCode !== 'CL') return null;
  if (!input.useDocuments || !input.documentNumber) return null;
  if (/^[0-9]+$/.test(input.documentNumber)) return null;
  return 'The DTE document number (folio) must contain only digits.';
}
