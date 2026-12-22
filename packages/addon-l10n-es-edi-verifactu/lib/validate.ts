// _check_record_values: the local checks before a Veri*Factu record is generated.
import { roundCurrency } from '@odoo/pkg-currency';
import { validClaveRegimen } from './const';
import { MAIN_TAX_TYPES, SUJETO_TAX_TYPES } from './tax';
import type { TaxDetail, VerifactuMoveType } from './types';

export type VerifactuErrorCode =
  | 'company_nif_length'
  | 'record_name_length'
  | 'waiting_document'
  | 'already_registered'
  | 'not_registered'
  | 'no_certificate'
  | 'missing_invoice_date'
  | 'missing_substituted_document'
  | 'missing_substituted_reversal'
  | 'missing_refunded_document'
  | 'missing_refund_reason'
  | 'simplified_refund'
  | 'missing_partner'
  | 'missing_applicability'
  | 'no_taxes'
  | 'unsupported_tax_type'
  | 'no_sujeto_nonzero'
  | 'multiple_recargo_taxes'
  | 'missing_clave_regimen'
  | 'invalid_clave_regimen'
  | 'multiple_applicabilities'
  | 'multiple_main_taxes_per_line';

/** Odoo raises translated strings; the English source text is kept next to a stable code. */
export interface VerifactuError {
  code: VerifactuErrorCode;
  message: string;
}

/** `vals` of `_check_record_values` (verifactu_document.py:344-451) reduced to plain values. */
export interface CheckRecordValuesInput {
  companyNif: string | null;
  name: string | null;
  hasWaitingDocuments: boolean;
  verifactuState: string | null;
  cancellation: boolean;
  hasCertificate: boolean;
  invoiceDate: unknown;
  verifactuMoveType: VerifactuMoveType;
  hasSubstitutedDocument: boolean;
  hasSubstitutedDocumentReversal: boolean;
  hasRefundedDocument: boolean;
  invoiceType: string | null;
  isSimplified: boolean;
  /** `partner and partner != l10n_es.partner_simplified`. */
  partnerIsSpecified: boolean;
  l10nEsApplicability: string | null;
  taxDetails: TaxDetail[];
  taxDetailsPerRecord: TaxDetail[][];
  sujetoTaxTypes?: readonly string[];
  mainTaxTypes?: readonly string[];
  applicabilityNameMap?: Record<string, string | undefined>;
  taxTypeFieldLabel?: string;
  taxTypeLabels?: Record<string, string | undefined>;
}

const IGNORED_TAX_TYPES = ['ignore', 'retencion'];

/** Python `str` of the values interpolated in Odoo's messages (None, True, False). */
function pythonStr(value: unknown): string {
  if (value === null || value === undefined) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  return String(value);
}

/**
 * `_check_record_values` (verifactu_document.py:344-451): identity and certificate
 * presence, the move type / refund documents coherence, simplified and partner rules,
 * applicability, and per grouping key the supported tax types, no-subject amounts, single
 * recargo, ClaveRegimen validity; then one applicability per document and one main tax per
 * line. Returns Odoo's errors in source order with their English source text.
 */
export function checkRecordValues(input: CheckRecordValuesInput): VerifactuError[] {
  const errors: VerifactuError[] = [];
  const push = (code: VerifactuErrorCode, message: string): void => {
    errors.push({ code, message });
  };
  const registered =
    input.verifactuState === 'registered_with_errors' || input.verifactuState === 'accepted';
  const sujetoTaxTypes = input.sujetoTaxTypes ?? SUJETO_TAX_TYPES;
  const mainTaxTypes = input.mainTaxTypes ?? MAIN_TAX_TYPES;

  if (input.companyNif === null || input.companyNif.length !== 9) {
    push(
      'company_nif_length',
      `The NIF '${pythonStr(input.companyNif)}' of the company is not exactly 9 characters long.`,
    );
  }
  if (!input.name || input.name.length > 60) {
    push(
      'record_name_length',
      `The name of the record is not between 1 and 60 characters long: ${pythonStr(input.name)}.`,
    );
  }
  if (input.hasWaitingDocuments) {
    push('waiting_document', 'We are waiting to send a Veri*Factu record to the AEAT already.');
  }
  if (!input.cancellation && registered) {
    push('already_registered', 'The record is Veri*Factu registered already.');
  }
  if (input.cancellation && !registered) {
    push('not_registered', 'The cancelled record is not Veri*Factu registered (inside Odoo).');
  }
  if (!input.hasCertificate) {
    push('no_certificate', 'There is no certificate configured for Veri*Factu on the company.');
  }
  if (!input.invoiceDate) {
    push('missing_invoice_date', 'The invoice date is missing.');
  }
  if (input.verifactuMoveType === 'correction_substitution' && !input.hasSubstitutedDocument) {
    push(
      'missing_substituted_document',
      'There is no Veri*Factu document for the substituted record.',
    );
  }
  if (
    input.verifactuMoveType === 'correction_substitution' &&
    !input.hasSubstitutedDocumentReversal
  ) {
    push(
      'missing_substituted_reversal',
      'There is no Veri*Factu document for the reversal of the substituted record.',
    );
  }
  if (
    (input.verifactuMoveType === 'correction_incremental' ||
      input.verifactuMoveType === 'reversal_for_substitution') &&
    !input.hasRefundedDocument
  ) {
    push('missing_refunded_document', 'There is no Veri*Factu document for the refunded record.');
  }
  const needRefundReason =
    input.verifactuMoveType === 'correction_incremental' ||
    input.verifactuMoveType === 'correction_substitution';
  if (needRefundReason && !input.invoiceType) {
    push('missing_refund_reason', 'The refund reason is not specified.');
  }
  if (needRefundReason && input.invoiceType !== 'R5' && input.isSimplified) {
    push(
      'simplified_refund',
      `A refund with Refund Reason ${pythonStr(input.invoiceType)} is not simplified (it needs a partner).`,
    );
  }
  if (input.verifactuMoveType === 'invoice' && !input.partnerIsSpecified && !input.isSimplified) {
    push('missing_partner', 'A non-simplified invoice needs a partner.');
  }
  if (!input.l10nEsApplicability) {
    push('missing_applicability', 'Missing Veri*Factu Tax Applicability (Impuesto).');
  }

  const supportedTaxTypes = [
    ...sujetoTaxTypes,
    ...IGNORED_TAX_TYPES,
    'no_sujeto',
    'no_sujeto_loc',
    'recargo',
    'exento',
  ];
  if (input.taxDetails.length === 0) {
    push('no_taxes', 'There are no taxes set on the invoice');
  }
  for (const detail of input.taxDetails) {
    const key = detail.key;
    const taxType = key.l10nEsType;
    if (!supportedTaxTypes.includes(taxType)) {
      push(
        'unsupported_tax_type',
        `A tax with value '${input.taxTypeLabels?.[taxType] ?? taxType}' as ${input.taxTypeFieldLabel ?? 'l10n_es_type'} is not supported.`,
      );
    } else if (taxType === 'no_sujeto') {
      if (roundCurrency(key.amount, 0.01) !== 0 || roundCurrency(detail.taxAmount, 0.01) !== 0) {
        push('no_sujeto_nonzero', 'No Sujeto VAT taxes must have 0 amount.');
      }
    }
    if (key.recargoTaxes.length > 1) {
      push('multiple_recargo_taxes', 'Only a single recargo tax may be used per "main" tax.');
    }
    if (
      (input.l10nEsApplicability === '01' || input.l10nEsApplicability === '03') &&
      !key.claveRegimen
    ) {
      push('missing_clave_regimen', 'Missing Veri*Factu Regime Key (ClaveRegimen).');
    } else if (
      key.claveRegimen &&
      !validClaveRegimen(input.l10nEsApplicability).has(key.claveRegimen)
    ) {
      push(
        'invalid_clave_regimen',
        `'${key.claveRegimen}' is not a valid Veri*Factu Regime Key (ClaveRegimen).`,
      );
    }
  }

  const applicabilities = new Set(
    input.taxDetails
      .filter((detail) => mainTaxTypes.includes(detail.key.l10nEsType))
      .map((detail) => detail.key.l10nEsApplicability ?? ''),
  );
  if (applicabilities.size > 1) {
    const names = [...applicabilities].map(
      (applicability) => input.applicabilityNameMap?.[applicability] ?? applicability,
    );
    push(
      'multiple_applicabilities',
      `We only allow a single Veri*Factu Tax Applicability (Impuesto) per document: ${names.join(', ')}.`,
    );
  }

  for (const recordDetail of input.taxDetailsPerRecord) {
    const mainTaxDetails = recordDetail.filter((detail) =>
      mainTaxTypes.includes(detail.key.l10nEsType),
    );
    if (mainTaxDetails.length > 1) {
      push('multiple_main_taxes_per_line', 'We only allow a single "main" tax per line.');
      break;
    }
  }

  return errors;
}
