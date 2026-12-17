// Pure ports of the UBL party/address node values of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/
//   account_edi_xml_ubl_20._get_address_node       :614-629
//   account_edi_xml_ubl_20._get_party_node          :631-676
//   account_edi_xml_ubl_20._get_financial_account_node :678-700
//   account_edi_ubl._ubl_get_partner_address_node   :811-823
//   account_edi_ubl_pint._ubl_get_partner_address_node :171-175
//   account_edi_ubl_cen_en16931._ubl_get_partner_address_node :23-38
//
// Odoo reads partner records; here a partner is plain values. Node objects
// use Odoo's tag keys and {_text, ...attrs} leaves so a caller can serialize
// them with its own XML writer.

export interface NodeValue {
  readonly _text?: string | number | boolean | null;
  readonly [attribute: string]: unknown;
}

export type XmlNodeValue = NodeValue | XmlNode | XmlNode[] | null;

export interface XmlNode {
  [key: string]: XmlNodeValue;
}

export interface AddressRef {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly stateName?: string | null;
  readonly stateCode?: string | null;
  readonly countryCode?: string | null;
  readonly countryName?: string | null;
}

/** _get_address_node (account_edi_xml_ubl_20.py:614-629). */
export function getAddressNode(address: AddressRef): XmlNode {
  return {
    'cbc:StreetName': { _text: address.street ?? null },
    'cbc:AdditionalStreetName': { _text: address.street2 ?? null },
    'cbc:CityName': { _text: address.city ?? null },
    'cbc:PostalZone': { _text: address.zip ?? null },
    'cbc:CountrySubentity': { _text: address.stateName ?? null },
    'cbc:CountrySubentityCode': { _text: address.stateCode ?? null },
    'cac:Country': {
      'cbc:IdentificationCode': { _text: address.countryCode ?? null },
      'cbc:Name': { _text: address.countryName ?? null },
    },
  };
}

/**
 * _ubl_get_partner_address_node (account_edi_ubl.py:811-823) is the same
 * mapping as _get_address_node; kept as its own name for the ledger.
 */
export function getPartnerAddressNode(address: AddressRef): XmlNode {
  return getAddressNode(address);
}

/**
 * _ubl_get_partner_address_node override (account_edi_ubl_pint.py:171-175):
 * PINT drops the country subentity code and the country name.
 */
export function getPintPartnerAddressNode(address: AddressRef): XmlNode {
  const node = getAddressNode(address);
  node['cbc:CountrySubentityCode'] = null;
  const country = node['cac:Country'];
  if (country && !Array.isArray(country)) {
    (country as Record<string, unknown>)['cbc:Name'] = null;
  }
  return node;
}

export interface PartyRef {
  readonly id?: string | number | null;
  readonly name?: string | null;
  readonly displayName?: string | null;
  readonly phone?: string | null;
  readonly email?: string | null;
  readonly hasVat?: boolean;
  readonly vat?: string | null;
  readonly ref?: string | null;
  readonly countryCode?: string | null;
  readonly address: AddressRef;
  readonly commercialPartner: {
    readonly name?: string | null;
    readonly displayName?: string | null;
    readonly vat?: string | null;
    readonly ref?: string | null;
    readonly countryCode?: string | null;
    readonly address: AddressRef;
  };
}

/**
 * _get_party_node (account_edi_xml_ubl_20.py:631-676): the party name falls
 * back on the commercial partner's display name, the tax scheme exists only
 * with a VAT, and its id is NOT_EU_VAT when the VAT has no alphabetic country
 * prefix but the partner has a country.
 */
export function getPartyNode(party: PartyRef): XmlNode {
  const commercialPartner = party.commercialPartner;
  const partyNode: XmlNode = {
    'cbc:EndpointID': { _text: null, schemeID: null },
    'cac:PartyIdentification': { 'cbc:ID': { _text: commercialPartner.ref ?? null } },
    'cac:PartyName': {
      'cbc:Name': {
        _text: party.name ? (party.displayName ?? null) : (commercialPartner.displayName ?? null),
      },
    },
    'cac:PostalAddress': getAddressNode(party.address),
    'cac:PartyLegalEntity': {
      'cbc:RegistrationName': { _text: commercialPartner.name ?? null },
      'cbc:CompanyID': { _text: commercialPartner.vat ?? null },
      'cac:RegistrationAddress': getAddressNode(commercialPartner.address),
    },
    'cac:Contact': {
      'cbc:ID': { _text: party.id ?? null },
      'cbc:Name': { _text: party.name ?? null },
      'cbc:Telephone': { _text: party.phone ?? null },
      'cbc:ElectronicMail': { _text: party.email ?? null },
    },
  };
  if (party.hasVat) {
    const vat = commercialPartner.vat ?? '';
    const isNotEuVat =
      Boolean(commercialPartner.countryCode) &&
      Boolean(commercialPartner.vat) &&
      !/^[A-Za-z]{2}/.test(vat);
    partyNode['cac:PartyTaxScheme'] = {
      'cbc:RegistrationName': { _text: commercialPartner.name ?? null },
      'cbc:CompanyID': { _text: commercialPartner.vat ?? null },
      'cac:RegistrationAddress': getAddressNode(commercialPartner.address),
      'cac:TaxScheme': {
        'cbc:ID': { _text: isNotEuVat ? 'NOT_EU_VAT' : 'VAT' },
      },
    };
  }
  return partyNode;
}

export interface PartnerBankRef {
  readonly accountNumber: string;
  readonly bankBic?: string | null;
  readonly bankName?: string | null;
  readonly address?: AddressRef;
}

/**
 * _get_financial_account_node (account_edi_xml_ubl_20.py:678-700): the account
 * number without spaces, and a financial institution branch only with a BIC.
 */
export function getFinancialAccountNode(bank: PartnerBankRef): XmlNode {
  const financialInstitutionBranch: XmlNode | null = bank.bankBic
    ? {
        'cbc:ID': { _text: bank.bankBic, schemeID: 'BIC' },
        'cac:FinancialInstitution': {
          'cbc:ID': { _text: bank.bankBic, schemeID: 'BIC' },
          'cbc:Name': { _text: bank.bankName ?? null },
          'cac:Address': getAddressNode(bank.address ?? {}),
        },
      }
    : null;
  return {
    'cbc:ID': { _text: bank.accountNumber.replaceAll(' ', '') },
    'cac:FinancialInstitutionBranch': financialInstitutionBranch,
  };
}
