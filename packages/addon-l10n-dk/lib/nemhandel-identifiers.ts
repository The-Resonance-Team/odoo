// Pure Nemhandel identifier decisions from l10n_dk/models/res_partner.py.
// No ORM: inputs are plain values and the caller owns the records.
// Sources:
//   res_partner.py:13       APPLICATION_RESPONSE_CUSTOMISATION_ID
//   res_partner.py:35-58    fields and selections
//   res_partner.py:77-85    _compute_nemhandel_identifier_type
//   res_partner.py:87-102   _compute_nemhandel_identifier_value
//   res_partner.py:104-111  _compute_nemhandel_response_support
//   res_partner.py:113-118  _compute_is_using_nemhandel
//   res_partner.py:124-127  _check_nemhandel_send_oioubl
//   odoo/tools/business_data.py:34-78 split_vat

/** res_partner.py:13: the ApplicationResponse document OIOUBL profile id. */
export const APPLICATION_RESPONSE_CUSTOMISATION_ID =
  'busdox-docid-qns::urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2::ApplicationResponse##OIOUBL-2.1::2.1';

/** res_partner.py:14: HTTP timeout for Nemhandel lookups, in seconds. */
export const NEMHANDEL_TIMEOUT_SECONDS = 10;

export type NemhandelIdentifierType = '0088' | '0184' | '9918' | '0198';
export type NemhandelVerificationState = 'not_verified' | 'not_valid' | 'valid';
export type NemhandelProxyState = 'not_registered' | 'in_verification' | 'receiver' | 'rejected';

export interface NemhandelSelectionOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** res_partner.py:41-46: the endpoint type selection. */
export const NEMHANDEL_IDENTIFIER_TYPES: readonly NemhandelSelectionOption<NemhandelIdentifierType>[] =
  [
    { value: '0088', label: 'EAN/GLN' },
    { value: '0184', label: 'CVR' },
    { value: '9918', label: 'IBAN' },
    { value: '0198', label: 'SE' },
  ];

/** res_partner.py:25-33: endpoint verification states. */
export const NEMHANDEL_VERIFICATION_STATES: readonly NemhandelSelectionOption<NemhandelVerificationState>[] =
  [
    { value: 'not_verified', label: 'Not verified yet' },
    { value: 'not_valid', label: 'Not on Nemhandel' },
    { value: 'valid', label: 'Valid' },
  ];

/** res_company.py:27-35: the Nemhandel registration states. */
export const NEMHANDEL_PROXY_STATES: readonly NemhandelSelectionOption<NemhandelProxyState>[] = [
  { value: 'not_registered', label: 'Not registered' },
  { value: 'in_verification', label: 'In verification' },
  { value: 'receiver', label: 'Can send and receive' },
  { value: 'rejected', label: 'Rejected' },
];

export interface SplitVat {
  readonly countryCode: string;
  readonly vatNumber: string;
}

/**
 * split_vat (business_data.py:34-78) without stdnum normalization: the country
 * code is the explicit default or the VAT's two-letter prefix, void values map
 * to an empty number, and otherwise spaces/dots/hyphens are removed, the value
 * uppercased and the country prefix stripped. Odoo first tries the stdnum VAT
 * module; that normalization is a documented gap (docs/diff/l10n-dk.md), so
 * non-DK numbers that stdnum would rewrite may differ here.
 */
export function splitVat(vat: string | null | undefined, defaultCountryCode = ''): SplitVat {
  const raw = vat ?? '';
  let countryCode =
    defaultCountryCode || (/^[A-Za-z]{2}/.test(raw.slice(0, 2)) ? raw.slice(0, 2) : '');
  countryCode = countryCode.toUpperCase();
  if (!raw || raw === '/' || raw === 'na' || raw === 'NA') {
    return { countryCode, vatNumber: '' };
  }
  let vatNumber = raw.replaceAll(/[ .-]/g, '').toUpperCase();
  if (countryCode && vatNumber.startsWith(countryCode)) {
    vatNumber = vatNumber.slice(countryCode.length);
  }
  return { countryCode, vatNumber };
}

/**
 * _compute_nemhandel_identifier_type (res_partner.py:77-85): a Danish partner
 * defaults to CVR ('0184') when unset and keeps a chosen type; any other
 * country clears it (Odoo assigns False).
 */
export function computeNemhandelIdentifierType(input: {
  readonly countryCode: string | null;
  readonly currentType: NemhandelIdentifierType | null;
}): NemhandelIdentifierType | null {
  if (input.countryCode === 'DK') {
    return input.currentType ?? '0184';
  }
  return null;
}

/**
 * _compute_nemhandel_identifier_value (res_partner.py:87-102): a value the user
 * changed is kept, a Danish CVR endpoint uses the CVR's number part (or the
 * raw CVR when it has no DK prefix), and a non-Danish partner gets ''.
 */
export function computeNemhandelIdentifierValue(input: {
  readonly countryCode: string | null;
  readonly currentValue: string | null;
  readonly originValue: string | null;
  readonly identifierType: NemhandelIdentifierType | null;
  readonly cvr: string | null;
}): string | null {
  if ((input.currentValue ?? '') !== (input.originValue ?? '')) {
    // value changed, don't override it
    return input.currentValue;
  }
  if (input.countryCode === 'DK' && input.identifierType === '0184') {
    const { countryCode, vatNumber } = splitVat(input.cvr ?? '');
    return countryCode === 'DK' ? vatNumber : (input.cvr ?? '');
  }
  if (input.countryCode === 'DK') {
    return input.currentValue;
  }
  return '';
}

/**
 * _compute_nemhandel_response_support (res_partner.py:104-111): a valid
 * endpoint whose advertised documents include ApplicationResponse.
 */
export function computeNemhandelResponseSupport(input: {
  readonly verificationState: NemhandelVerificationState | null;
  readonly supportedDocuments: readonly string[] | null;
}): boolean {
  return Boolean(
    input.verificationState === 'valid' &&
    input.supportedDocuments &&
    input.supportedDocuments.includes(APPLICATION_RESPONSE_CUSTOMISATION_ID),
  );
}

/**
 * _compute_is_using_nemhandel (res_partner.py:113-118): the company has a
 * Nemhandel EDI user and the partner sends OIOUBL 2.1.
 */
export function computeIsUsingNemhandel(input: {
  readonly hasNemhandelUser: boolean;
  readonly invoiceEdiFormat: string | null;
}): boolean {
  return Boolean(input.hasNemhandelUser && input.invoiceEdiFormat === 'oioubl_21');
}

/**
 * _check_nemhandel_send_oioubl (res_partner.py:124-127): Nemhandel only
 * carries OIOUBL 2.1. Returns the constraint message, or null when valid.
 */
export function nemhandelSendFormatError(input: {
  readonly invoiceEdiFormat: string | null;
  readonly invoiceSendingMethod: string | null;
}): string | null {
  if (input.invoiceEdiFormat !== 'oioubl_21' && input.invoiceSendingMethod === 'nemhandel') {
    return 'On Nemhandel, only OIOUBL 2.1 is supported.';
  }
  return null;
}

/** res_partner.py:290: the '<type>:<value>' participant identity, lowercased. */
export function nemhandelEdiIdentification(type: string, value: string): string {
  return `${type}:${value}`.toLowerCase();
}
