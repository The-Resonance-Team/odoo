// Pure ports of the Serbian VAT split and party-node contributions of Odoo 20.
// Sources:
//   odoo-old/addons/l10n_rs_edi/models/account_edi_xml_ubl_21_rs.py
//     _get_party_node :36-60
//   odoo-old/odoo/tools/business_data.py
//     split_vat :34-73
//
// The base party node (address, names, contact, tax-scheme skeleton) belongs
// to account_edi_ubl_cii and stays with the caller; these helpers return only
// what the Serbian override writes. VAT validity is res.partner's
// _check_vat_number (stdnum), kept as a caller-supplied callback.

export interface SplitVatResult {
  readonly countryCode: string;
  readonly vatNumber: string;
}

/** The characters stdnum.util.clean strips in split_vat (business_data.py:63). */
const VAT_CLEAN_PATTERN = /[ .-]/g;

/**
 * split_vat (business_data.py:34-73): the country code is the default when
 * given, else the VAT's two-letter prefix; empty and placeholder VATs return
 * no number. Countries outside the excluded list are normalized by stdnum,
 * passed here as `compact` (its absence is the same as a failing stdnum
 * module); the fallback strips spaces, dots, dashes, then the country prefix.
 */
export function splitVat(
  vat: string | null | undefined,
  defaultCountryCode = '',
  compact?: (vat: string) => string,
): SplitVatResult {
  const raw = vat ?? '';
  const countryCode = (
    defaultCountryCode || (/^[A-Za-z]{2}/.test(raw) ? raw.slice(0, 2) : '')
  ).toUpperCase();

  if (!raw || ['/', 'na', 'NA'].includes(raw)) {
    return { countryCode, vatNumber: '' };
  }

  const excludedCountryCodes = ['CH', 'RO', 'RS', 'SM', 'US'];
  if (countryCode && !excludedCountryCodes.includes(countryCode) && compact) {
    try {
      return { countryCode, vatNumber: compact(raw) };
    } catch {
      // stdnum could not normalize it; Odoo falls through to prefix stripping.
    }
  }

  let vatNumber = raw.replace(VAT_CLEAN_PATTERN, '').toUpperCase();
  if (countryCode && vatNumber.startsWith(countryCode)) {
    vatNumber = vatNumber.slice(countryCode.length);
  }
  return { countryCode, vatNumber };
}

/** split_vat(vat, default_country_code='RS') as called at account_edi_xml_ubl_21_rs.py:41. */
export function splitRsVat(vat: string | null | undefined): SplitVatResult {
  return splitVat(vat, 'RS');
}

export interface XmlTextNode {
  readonly _text: string | null;
}

export interface RsEndpointIdNode {
  readonly _text: string;
  readonly schemeID: '9948';
}

/** The nodes _get_party_node (account_edi_xml_ubl_21_rs.py:36-60) overwrites. */
export interface RsPartyNodeOverrides {
  readonly 'cbc:EndpointID': RsEndpointIdNode;
  readonly 'cac:PartyIdentification'?: { readonly 'cbc:ID': XmlTextNode };
  readonly 'cac:PartyTaxScheme'?: { readonly 'cbc:CompanyID': XmlTextNode };
  readonly 'cac:PartyLegalEntity': { readonly 'cbc:CompanyID': XmlTextNode };
}

export interface RsPartyNodeInput {
  readonly vat?: string | null;
  readonly countryCode?: string | null;
  readonly publicFunds?: string | null;
  readonly registrationNumber?: string | null;
  /** res.partner._check_vat_number of the split country code and number. */
  readonly checkVatNumber: (countryCode: string, vatNumber: string) => boolean;
}

/**
 * _get_party_node (account_edi_xml_ubl_21_rs.py:36-60): EndpointID is always
 * the split VAT number under scheme 9948. A Serbian partner with public funds
 * gets a JBKJS PartyIdentification. PartyTaxScheme/CompanyID is the country
 * code plus number only when the VAT check passes; PartyLegalEntity/CompanyID
 * is always the registration number (null when unset, like Odoo's False).
 */
export function rsPartyNodeOverrides(input: RsPartyNodeInput): RsPartyNodeOverrides {
  const { countryCode: vatCountry, vatNumber } = splitRsVat(input.vat);
  const publicFundsId =
    input.countryCode === 'RS' && input.publicFunds
      ? { 'cbc:ID': { _text: `JBKJS: ${input.publicFunds}` } }
      : null;
  const taxSchemeCompanyId =
    vatCountry === 'RS' && input.checkVatNumber(vatCountry, vatNumber)
      ? { 'cbc:CompanyID': { _text: vatCountry + vatNumber } }
      : null;
  return {
    'cbc:EndpointID': { _text: vatNumber, schemeID: '9948' },
    ...(publicFundsId ? { 'cac:PartyIdentification': publicFundsId } : {}),
    ...(taxSchemeCompanyId ? { 'cac:PartyTaxScheme': taxSchemeCompanyId } : {}),
    'cac:PartyLegalEntity': { 'cbc:CompanyID': { _text: input.registrationNumber ?? null } },
  };
}
