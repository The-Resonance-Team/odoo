// Pure partner and identification helpers for the MyInvois export.
// Sources:
//   odoo-old/addons/l10n_my_edi/models/res_partner.py
//   odoo-old/addons/l10n_my_edi/models/account_edi_xml_ubl_my.py
//   odoo-old/addons/l10n_my_edi/models/l10n_my_edi_industry_classification.py
// Recordsets, compute wiring, stored fields and the proxy round-trip stay in
// the caller.

import type { PartyRole } from './types';

export interface TinPartner {
  readonly malaysianTin?: string | null;
  readonly vat?: string | null;
}

/**
 * `_l10n_my_edi_get_tin_for_myinvois` (res_partner.py:130-136): the dedicated
 * Malaysian TIN wins over the VAT so a foreign contact can keep its VAT.
 * Odoo may return False; the rewrite returns null.
 */
export function getTinForMyinvois(partner: TinPartner): string | null {
  return partner.malaysianTin || partner.vat || null;
}

const IDENTIFICATION_NUMBER_PLACEHOLDERS: Readonly<Record<string, string>> = {
  NRIC: '830503114923',
  BRN: '202201234565',
  PASSPORT: 'A00000000',
  ARMY: '830805134983',
};

/**
 * `_compute_l10n_my_identification_number_placeholder` (res_partner.py:76-90,
 * res_company.py:75-93): a hint per identification type, 'N/A' otherwise.
 */
export function identificationNumberPlaceholder(type: string | null | undefined): string {
  return (type && IDENTIFICATION_NUMBER_PLACEHOLDERS[type]) || 'N/A';
}

/**
 * `_compute_l10n_my_edi_display_tin_warning` (res_partner.py:66-73): the
 * warning is shown for companies registered with MyInvois, and only when an
 * identification number exists (a partner without one cannot be validated).
 */
export function displayTinWarning(input: {
  readonly proxyType?: string | null;
  readonly identificationNumber?: string | null;
}): boolean {
  const isEdiUsed = input.proxyType === 'l10n_my_edi';
  return isEdiUsed && Boolean(input.identificationNumber);
}

/** `_compute_display_name` of the classification model (l10n_my_edi_industry_classification.py:25-30). */
export function industryClassificationDisplayName(classification: {
  readonly code: string;
  readonly name: string;
}): string {
  return `${classification.code} ${classification.name}`;
}

/**
 * `_compute_l10n_my_edi_industrial_classification` (res_partner.py:92-97):
 * an unset classification falls back to the default one (class 00000).
 */
export function industrialClassificationOrDefault<T>(input: {
  readonly current?: T | null;
  readonly defaultClassification?: T | null;
}): T | null {
  return input.current ?? input.defaultClassification ?? null;
}

export interface PartyIdentification {
  readonly value: string;
  readonly schemeId: string;
}

export interface PartyIdentificationInput {
  readonly role: PartyRole;
  readonly documentTypeCode: string;
  readonly tin: string | null;
  readonly identificationType?: string | null;
  readonly identificationNumber?: string | null;
  readonly sstRegistrationNumber?: string | null;
  readonly ttxRegistrationNumber?: string | null;
}

const INVOICE_TYPE_CODES = new Set(['01', '02', '03', '04']);
const SELF_BILLED_TYPE_CODES = new Set(['11', '12', '13', '14']);

/**
 * `_get_myinvois_document_party_identification_node`
 * (account_edi_xml_ubl_my.py:257-308): the TIN, then the identification
 * number, SST and (supplier only) TTX. On regular invoices the customer's
 * generic TIN 'EI00000000030' becomes 'EI00000000020'; on self-billed
 * invoices the supplier's 'EI00000000020' becomes 'EI00000000030'.
 */
export function partyIdentificationIds(input: PartyIdentificationInput): PartyIdentification[] {
  let tin = input.tin;
  if (
    INVOICE_TYPE_CODES.has(input.documentTypeCode) &&
    tin === 'EI00000000030' &&
    input.role === 'customer'
  ) {
    tin = 'EI00000000020';
  } else if (
    SELF_BILLED_TYPE_CODES.has(input.documentTypeCode) &&
    tin === 'EI00000000020' &&
    input.role === 'supplier'
  ) {
    tin = 'EI00000000030';
  }

  const identifications: PartyIdentification[] = [{ value: tin ?? '', schemeId: 'TIN' }];
  if (input.identificationType && input.identificationNumber) {
    identifications.push({ value: input.identificationNumber, schemeId: input.identificationType });
    if (input.sstRegistrationNumber) {
      identifications.push({ value: input.sstRegistrationNumber, schemeId: 'SST' });
    }
    if (input.ttxRegistrationNumber && input.role === 'supplier') {
      identifications.push({ value: input.ttxRegistrationNumber, schemeId: 'TTX' });
    }
  }
  return identifications;
}

/** The SST check of `_export_myinvois_document_constraints` (account_edi_xml_ubl_my.py:600-602). */
export function hasTooManySstNumbers(sstRegistrationNumber: string | null | undefined): boolean {
  return Boolean(sstRegistrationNumber) && (sstRegistrationNumber as string).split(';').length > 2;
}

/** `_commercial_fields` (res_partner.py:139-140). */
export function commercialFields(): string[] {
  return [
    'l10n_my_identification_type',
    'l10n_my_identification_number',
    'l10n_my_edi_industrial_classification',
    'l10n_my_edi_malaysian_tin',
  ];
}

/** `_get_frontend_writable_fields` (res_partner.py:142-146). */
export function frontendWritableFields(): Set<string> {
  return new Set([
    'l10n_my_identification_type',
    'l10n_my_identification_number',
    'l10n_my_edi_industrial_classification',
  ]);
}

export interface TinValidationInput {
  readonly tin: string | null;
  readonly identificationType?: string | null;
  readonly identificationNumber?: string | null;
  readonly hasProxyUser: boolean;
}

/**
 * The guards of `action_validate_tin` (res_partner.py:100-109). Returns the
 * error message Odoo raises, or null when the proxy call could be made.
 */
export function tinValidationError(input: TinValidationInput): string | null {
  if (!input.tin || !input.identificationType || !input.identificationNumber) {
    return 'In order to validate the TIN, you must provide the Identification type and number.';
  }
  if (!input.hasProxyUser) {
    return 'Please register for the E-Invoicing service in the settings first.';
  }
  return null;
}

/** The TIN validation outcome of a successful proxy answer (res_partner.py:120-126). */
export function tinValidationStateFromProxy(success: boolean | undefined): 'valid' | 'invalid' {
  return success ? 'valid' : 'invalid';
}
