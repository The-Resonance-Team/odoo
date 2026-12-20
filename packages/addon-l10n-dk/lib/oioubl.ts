import { splitStreet } from '@odoo/addon-base-address-extended';
import { formatFloat } from '@odoo/addon-account-edi-ubl-cii';

// Pure OIOUBL 2.1 export helpers from
// l10n_dk/models/account_edi_xml_oioubl_21.py. No ORM and no XML writer: the
// functions return plain node values the caller places in its document tree.
// Sources:
//   account_edi_xml_oioubl_21.py:8      agency id
//   :10-23   UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING
//   :25-30   SCHEME_ID_MAPPING
//   :33-37   format_vat_number
//   :52-53   _export_invoice_filename
//   :55-57   _get_currency_decimal_places
//   :59-61   _get_customization_id
//   :80-103  _add_invoice_header_nodes
//   :105-112 _get_document_type_code_node
//   :114-133 _get_address_node
//   :135-170 _get_party_node
//   :218-229 _add_invoice_monetary_total_nodes (TaxExclusiveAmount is tax only)
/** account_edi_xml_oioubl_21.py:8: the Danish agency id used in scheme attributes. */
export const DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID = '320';

/** account_edi_xml_oioubl_21.py:10-23: UBL tax category id -> OIOUBL id. */
export const UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING: Readonly<Record<string, string>> = {
  AE: 'ReverseCharge',
  E: 'ZeroRated',
  S: 'StandardRated',
  Z: 'ZeroRated',
  G: 'ZeroRated',
  O: 'ZeroRated',
  K: 'ReverseCharge',
  L: 'ZeroRated',
  M: 'ZeroRated',
};

/** account_edi_xml_oioubl_21.py:25-30: Nemhandel endpoint type -> OIOUBL scheme id. */
export const SCHEME_ID_MAPPING: Readonly<Record<string, string>> = {
  '0088': 'GLN',
  '0184': 'DK:CVR',
  '9918': 'IBAN',
  '0198': 'DK:SE',
};

/** One value in an OIOUBL node tree (Odoo's dict-of-dicts node convention). */
export type XmlNodeValue = string | number | null | undefined;
export interface XmlNode {
  readonly [key: string]: XmlNodeValue | XmlNode;
}

/**
 * format_vat_number (account_edi_xml_oioubl_21.py:33-37): spaces removed, and
 * a VAT that starts with two digits gets the country code prefix.
 */
export function formatVatNumber(countryCode: string | null, vat: string | null): string {
  let value = (vat ?? '').replaceAll(' ', '');
  if (/^\d{2}/.test(value)) {
    value = `${(countryCode ?? '').toUpperCase()}${value}`;
  }
  return value;
}

/** _export_invoice_filename (account_edi_xml_oioubl_21.py:52-53). */
export function oioublExportFilename(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_oioubl_21.xml`;
}

/** _get_currency_decimal_places (account_edi_xml_oioubl_21.py:55-57): always 2. */
export function oioublCurrencyDecimalPlaces(): number {
  return 2;
}

/** _get_customization_id (account_edi_xml_oioubl_21.py:59-61). */
export function oioublCustomizationId(processType = 'billing'): string | null {
  return processType === 'billing' ? 'OIOUBL-2.1' : null;
}

/** _add_invoice_header_nodes profile id (account_edi_xml_oioubl_21.py:85-90). */
export function oioublProfileIdNode(): XmlNode {
  return {
    _text: 'Procurement-BilSim-1.0',
    schemeID: 'urn:oioubl:id:profileid-1.6',
    schemeAgencyID: DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID,
  };
}

/**
 * _add_invoice_header_nodes type codes (account_edi_xml_oioubl_21.py:91-102):
 * invoice 380, credit note 381, keyed by the document type.
 */
export function oioublInvoiceTypeCodeNode(documentType: 'invoice' | 'credit_note'): {
  readonly invoice: XmlNode | null;
  readonly creditNote: XmlNode | null;
} {
  return {
    invoice:
      documentType === 'invoice'
        ? {
            _text: 380,
            listID: 'urn:oioubl:codelist:invoicetypecode-1.2',
            listAgencyID: DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID,
          }
        : null,
    creditNote:
      documentType === 'credit_note'
        ? {
            _text: 381,
            listID: 'urn:oioubl:codelist:invoicetypecode-1.2',
            listAgencyID: DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID,
          }
        : null,
  };
}

/** _get_document_type_code_node (account_edi_xml_oioubl_21.py:105-112). */
export function oioublDocumentTypeCodeNode(moveType: string): XmlNode {
  return {
    _text: moveType === 'out_invoice' ? '380' : '381',
    listAgencyID: '6',
    listID: 'UN/ECE 1001',
  };
}

/** _get_address_node OIOUBL additions (account_edi_xml_oioubl_21.py:114-133). */
export function oioublAddressNodes(street: string | null): XmlNode {
  const address = splitStreet(street ?? '');
  return {
    'cbc:AddressFormatCode': {
      _text: 'StructuredDK',
      listAgencyID: DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID,
      listID: 'urn:oioubl:codelist:addressformatcode-1.1',
    },
    'cbc:StreetName': { _text: address.streetName },
    'cbc:BuildingNumber': { _text: address.streetNumber },
  };
}

/**
 * _get_party_node PartyLegalEntity CompanyID (account_edi_xml_oioubl_21.py:139-150):
 * the legal registration id (falling back to the VAT), with the CVR scheme
 * only when the VAT starts 'DK'.
 */
export function oioublPartyLegalEntityCompanyIdNode(input: {
  readonly countryCode: string | null;
  readonly vat: string | null;
  readonly legalValue: string | null;
}): XmlNode {
  const vat = formatVatNumber(input.countryCode, input.vat);
  const cvr = formatVatNumber(input.countryCode, input.legalValue) || vat;
  return {
    _text: cvr,
    schemeID: vat.slice(0, 2) === 'DK' ? 'DK:CVR' : 'ZZZ',
  };
}

/**
 * _get_party_node PartyTaxScheme (account_edi_xml_oioubl_21.py:151-165): no
 * node for an empty or '/' VAT; the scheme is DK:SE for a Danish VAT only.
 */
export function oioublPartyTaxSchemeNodes(vatValue: string | null): XmlNode | null {
  const vat = vatValue ?? '';
  if (!vat || vat === '/') return null;
  return {
    'cbc:CompanyID': {
      _text: vat,
      schemeID: vat.slice(0, 2) === 'DK' ? 'DK:SE' : 'ZZZ',
    },
    'cac:TaxScheme': {
      'cbc:ID': { _text: 63, schemeID: 'urn:oioubl:id:taxschemeid-1.5' },
      'cbc:Name': { _text: 'Moms' },
    },
  };
}

/**
 * _get_party_node EndpointID / PartyIdentification (account_edi_xml_oioubl_21.py:166-180):
 * CVR and SE endpoints carry a 'DK' prefix, and the scheme comes from the
 * identifier type. An unmapped type is a programming error in Odoo (KeyError).
 */
export function oioublPartyIdentificationNode(input: {
  readonly identifierType: string | null;
  readonly identifierValue: string | null;
  readonly partnerRef: string | null;
}): { readonly endpointId: XmlNode | null; readonly partyIdentification: XmlNode | null } {
  const scheme = input.identifierType ? SCHEME_ID_MAPPING[input.identifierType] : undefined;
  const prefixed = (value: string): string =>
    `${input.identifierType === '0184' || input.identifierType === '0198' ? 'DK' : ''}${value}`;

  let endpointId: XmlNode | null = null;
  if (input.identifierType && input.identifierValue) {
    if (scheme === undefined)
      throw new Error(`unknown Nemhandel identifier type ${input.identifierType}`);
    endpointId = { _text: prefixed(input.identifierValue), schemeID: scheme };
  }

  let partyIdentification: XmlNode | null = null;
  const identification = input.identifierValue || input.partnerRef;
  if (identification) {
    if (scheme === undefined)
      throw new Error(`unknown Nemhandel identifier type ${input.identifierType}`);
    partyIdentification = {
      'cbc:ID': { _text: prefixed(identification), schemeID: scheme },
    };
  }
  return { endpointId, partyIdentification };
}

/** _get_tax_category_node (account_edi_xml_oioubl_21.py:231-252): mapped id + OIOUBL scheme. */
export function oioublTaxCategoryIdNode(ublId: string): XmlNode {
  return {
    _text: UBL_TO_OIOUBL_TAX_CATEGORY_ID_MAPPING[ublId],
    schemeID: 'urn:oioubl:id:taxcategoryid-1.3',
    schemeAgencyID: DANISH_NATIONAL_IT_AND_TELECOM_AGENCY_ID,
  };
}

/** The OIOUBL tax scheme shared by PartyTaxScheme and TaxCategory. */
export function oioublTaxSchemeNode(): XmlNode {
  return {
    'cbc:ID': { _text: 63, schemeID: 'urn:oioubl:id:taxschemeid-1.5' },
    'cbc:Name': { _text: 'Moms' },
  };
}

/**
 * _add_invoice_monetary_total_nodes (account_edi_xml_oioubl_21.py:218-229):
 * in OIOUBL TaxExclusiveAmount means the tax only, formatted at 2 decimals.
 */
export function oioublTaxExclusiveAmount(input: {
  readonly taxInclusiveAmount: number;
  readonly taxExclusiveAmount: number;
}): string | null {
  return formatFloat(input.taxInclusiveAmount - input.taxExclusiveAmount, 2);
}

/** _add_invoice_monetary_total_nodes: PrepaidAmount is dropped when zero. */
export function oioublPrepaidAmountNode(prepaidAmount: string | null): XmlNode | null {
  if (prepaidAmount === null || prepaidAmount === '0.00') return null;
  return { _text: prepaidAmount };
}

/** _add_invoice_payment_means_nodes (account_edi_xml_oioubl_21.py:198-216). */
export function oioublPaymentMeansCodeNode(): XmlNode {
  return { _text: 1, name: 'unknown' };
}

/**
 * _add_invoice_payment_means_nodes address removal
 * (account_edi_xml_oioubl_21.py:205-216): the financial institution address is
 * dropped when the invoice bank belongs to the supplier and the account has a
 * branch with an institution.
 */
export function oioublDropFinancialInstitutionAddress(input: {
  readonly invoiceBankInSupplierBanks: boolean;
  readonly hasFinancialAccount: boolean;
  readonly hasBranch: boolean;
  readonly hasInstitution: boolean;
}): boolean {
  return (
    input.invoiceBankInSupplierBanks &&
    input.hasFinancialAccount &&
    input.hasBranch &&
    input.hasInstitution
  );
}

/**
 * _get_tax_category_node (account_edi_xml_oioubl_21.py:231-252): the mapped id,
 * the OIOUBL tax scheme, and no cbc:Name (OIOUBL forbids it outside NES).
 */
export function oioublTaxCategoryNode(ublId: string): XmlNode {
  return {
    'cbc:ID': oioublTaxCategoryIdNode(ublId),
    'cac:TaxScheme': oioublTaxSchemeNode(),
    'cbc:Name': null,
  };
}

/** _get_tax_subtotal_node (account_edi_xml_oioubl_21.py:172-176): no Percent node. */
export function oioublTaxSubtotalNode(node: XmlNode): XmlNode {
  const { 'cbc:Percent': _removed, ...rest } = node;
  return rest;
}

/**
 * _add_document_line_price_nodes (account_edi_xml_oioubl_21.py:276-292):
 * OIOUBL's PriceAmount is the discounted gross unit price, rounded to the
 * product-price precision. The rounding uses the dependency's float format.
 */
export function oioublLinePriceAmount(input: {
  readonly grossPriceUnit: number;
  readonly discount: number;
  readonly precisionDigits: number;
}): number | null {
  const formatted = formatFloat(
    input.grossPriceUnit * (1 - input.discount / 100),
    input.precisionDigits,
  );
  return formatted === null ? null : Number(formatted);
}
