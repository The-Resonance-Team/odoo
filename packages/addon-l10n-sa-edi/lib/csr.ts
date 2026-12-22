// Pure ZATCA certificate-signing-request values.
// Source: odoo-old/addons/l10n_sa_edi/models/certificate.py
//   CERT_TEMPLATE_NAME                 :11-15
//   MAX_ALLOWED_CSR_VALUE_LENGTH       :17
//   _l10n_sa_get_csr_vals              :29-86
//   _l10n_sa_validate_csr_vals         :88-101
//   _l10n_sa_get_csr_bin (values part) :103-166
// The X509/DER assembly and signing are cryptography, handled by the caller.

export const MAX_ALLOWED_CSR_VALUE_LENGTH = 64;

/** CERT_TEMPLATE_NAME (certificate.py:11-15), as ASN.1 tag/length/value bytes. */
export function certificateTemplateName(apiMode: string): Uint8Array {
  const isProduction = apiMode === 'prod';
  const value = isProduction ? 'ZATCA-Code-Signing' : 'PREZATCA-Code-Signing';
  // Python bytes literals: b'\x0c\x12...' for prod, b'\x13\x15...' otherwise.
  const tag = isProduction ? 0x0c : 0x13;
  const bytes = new Uint8Array(2 + value.length);
  bytes[0] = tag;
  bytes[1] = value.length;
  for (let index = 0; index < value.length; index += 1) {
    bytes[2 + index] = value.charCodeAt(index);
  }
  return bytes;
}

export interface CsrValue {
  readonly value: string | Uint8Array;
  readonly name: string;
}

export interface CsrCompanyRef {
  readonly countryCode: string;
  readonly name: string;
  readonly vat: string;
  readonly city: string;
  readonly stateName: string;
  readonly street: string;
  readonly apiMode: string;
}

export interface CsrParentCompanyRef {
  readonly name: string;
  readonly vat: string;
}

export interface CsrJournalRef {
  readonly id: number;
  readonly code: string;
  readonly name: string;
}

/** _l10n_sa_get_csr_invoice_type (res_company.py:57-67): always both invoice types. */
export function csrInvoiceType(): string {
  return '1100';
}

/**
 * _l10n_sa_get_csr_vals (certificate.py:29-86): the ordered CSR fields. The
 * parent company, when any, shifts the organization unit/name and VAT fields.
 */
export function csrVals(input: {
  readonly company: CsrCompanyRef;
  readonly parentCompany?: CsrParentCompanyRef | null;
  readonly journal: CsrJournalRef;
  readonly industryName?: string | null;
  /** Odoo's `release.major_version`; the rewrite passes it in. */
  readonly releaseMajorVersion: string;
}): Record<string, CsrValue> {
  const { company, parentCompany, journal } = input;
  return {
    country_name: { value: company.countryCode, name: 'Country Name' },
    org_unit_name: {
      value: parentCompany ? company.name : company.vat.slice(0, 10),
      name: 'Company Name',
    },
    org_name: {
      value: parentCompany ? parentCompany.name : company.name,
      name: parentCompany ? 'Parent Company Name' : 'Company Name',
    },
    common_name: {
      value: `${journal.code}-${journal.name}-${company.name}`,
      name: 'Common Name',
    },
    org_id: {
      value: parentCompany ? parentCompany.vat : company.vat,
      name: parentCompany ? 'Parent Company VAT' : 'Company VAT',
    },
    state_name: { value: company.stateName, name: 'State/Province Name' },
    locality_name: { value: company.city, name: 'Locality Name' },
    egs_serial: {
      value: `1-Odoo|2-${input.releaseMajorVersion}|3-${journal.id}`,
      name: 'Journal Serial Number',
    },
    org_uid: { value: company.vat, name: 'Company VAT' },
    invoice_type: { value: csrInvoiceType(), name: 'Invoice Type' },
    location: { value: company.street, name: 'Street' },
    industry: { value: input.industryName || 'Other', name: 'Partner Industry Name' },
    cert_tmp: {
      value: certificateTemplateName(company.apiMode),
      name: 'Certificate Template Name',
    },
  };
}

/** Byte length of a CSR value, UTF-8 for strings (certificate.py:90). */
export function csrValueByteLength(value: string | Uint8Array): number {
  return typeof value === 'string' ? Buffer.byteLength(value, 'utf8') : value.length;
}

/**
 * _l10n_sa_validate_csr_vals (certificate.py:88-101): every value longer than
 * 64 bytes is reported; a company-name problem adds the post-onboarding hint.
 * Odoo iterates a set, the rewrite keeps field order.
 */
export function validateCsrVals(vals: Readonly<Record<string, CsrValue>>): string | null {
  const errorFields: string[] = [];
  for (const data of Object.values(vals)) {
    if (csrValueByteLength(data.value) > MAX_ALLOWED_CSR_VALUE_LENGTH) {
      errorFields.push(data.name);
    }
  }
  if (!errorFields.length) {
    return null;
  }
  const companyFields = ['Company Name', 'Parent Company Name'];
  const companyMessage = errorFields.some((field) => companyFields.includes(field))
    ? '<br/><br/>Once the journal is onboarded, please update the company name to match the one listed on the VAT Registration Certificate.'
    : '';
  return (
    `Please make sure the following fields are shorter than ${MAX_ALLOWED_CSR_VALUE_LENGTH} bytes ` +
    `(note that Arabic or special characters take more space):  <br/>- ${errorFields.join(' <br/>- ')}${companyMessage}`
  );
}

export interface CsrAttribute {
  readonly oid: string;
  readonly value: string;
}

/** Subject name attributes in _l10n_sa_get_csr_bin order (certificate.py:112-127). */
export function csrSubjectNames(vals: Readonly<Record<string, CsrValue>>): CsrAttribute[] {
  const value = (key: string) => String(vals[key].value);
  return [
    { oid: '2.5.4.6', value: value('country_name') },
    { oid: '2.5.4.11', value: value('org_unit_name') },
    { oid: '2.5.4.10', value: value('org_name') },
    { oid: '2.5.4.3', value: value('common_name') },
    { oid: '2.5.4.97', value: value('org_id') },
    { oid: '2.5.4.8', value: value('state_name') },
    { oid: '2.5.4.7', value: value('locality_name') },
  ];
}

/**
 * Subject alternative directory-name attributes (certificate.py:131-144):
 * EGS serial, organization UID, invoice type, location, industry.
 */
export function csrAlternativeNames(vals: Readonly<Record<string, CsrValue>>): CsrAttribute[] {
  const value = (key: string) => String(vals[key].value);
  return [
    { oid: '2.5.4.4', value: value('egs_serial') },
    { oid: '0.9.2342.19200300.100.1.1', value: value('org_uid') },
    { oid: '2.5.4.12', value: value('invoice_type') },
    { oid: '2.5.4.26', value: value('location') },
    { oid: '2.5.4.15', value: value('industry') },
  ];
}

/** The Microsoft certificate-template extension OID (certificate.py:147). */
export const CERTIFICATE_TEMPLATE_OID = '1.3.6.1.4.1.311.20.2';
