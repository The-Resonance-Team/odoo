// Source: odoo-old/addons/l10n_ae_ubl_pint/models/
//   res_partner.py:26-47          _l10n_ae_pint_get_errors
//   account_edi_xml_pint_ae.py:161-170  _ubl_get_partner_address_node
//   account_edi_xml_pint_ae.py:129-148  _ubl_add_accounting_customer_party_identification_nodes
//   account_edi_xml_pint_ae.py:150-159  _ubl_add_accounting_customer_party_tax_scheme_nodes
//   account_edi_xml_pint_ae.py:113-127  _ubl_add_accounting_supplier_party_tax_scheme_nodes
//   account_edi_xml_pint_ae.py:463-485  _ubl_add_party_legal_entity_nodes
//
// Partner records are plain values; an unset field is null like Odoo False.

import type { NodeValue, XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { AE_COUNTRY_SUBENTITY_CODES } from './constants';
import type { AeError } from './errors';

export interface AeRegistrationPartner {
  readonly registrationIdentifier?: string | null;
  readonly registrationIdentifierType?: string | null;
  /** The code of `l10n_ae_passport_issuing_country_id`, as the set indicator. */
  readonly passportIssuingCountryCode?: string | null;
  readonly authorityName?: string | null;
}

/**
 * _l10n_ae_pint_get_errors (res_partner.py:26-47): with a registration
 * identifier, a Passport needs its issuing country (ibr-010-ae/ibr-012-ae)
 * and a Commercial/Trade license its authority name (ibr-101-ae/ibr-172-ae).
 * The messages are Odoo's English source strings.
 */
export function getAePartnerErrors(partner: AeRegistrationPartner): AeError[] {
  const errors: AeError[] = [];
  if (!partner.registrationIdentifier) {
    return errors;
  }
  if (partner.registrationIdentifierType === 'PAS' && !partner.passportIssuingCountryCode) {
    errors.push({
      message:
        'Partner(s) with a Passport registration identifier should have their Passport Issuing Country set.',
      errorCode: 'l10n_ae_pint_partner_passport_issuing_country_missing',
      level: 'danger',
    });
  }
  if (partner.registrationIdentifierType === 'TL' && !partner.authorityName) {
    errors.push({
      message:
        'Partner(s) with a Commercial/Trade License registration identifier should have their Authority Name set.',
      errorCode: 'l10n_ae_pint_partner_authority_name_missing',
      level: 'danger',
    });
  }
  return errors;
}

/**
 * _ubl_add_party_legal_entity_nodes (account_edi_xml_pint_ae.py:463-485):
 * always one legal entity, its registration name mandatory. Its CompanyID is
 * the AE legal registration identifier with its type (BTAE-15/BTAE-16), plus
 * the authority name for a TL or the issuing country code for a PAS, and no
 * text at all when there is no identifier.
 */
export function getAePartyLegalEntityNodes(
  partner: AeRegistrationPartner & { readonly name?: string | null },
): XmlNode[] {
  let companyId: NodeValue = { _text: null };
  if (partner.registrationIdentifier) {
    companyId = {
      _text: partner.registrationIdentifier,
      schemeAgencyID: partner.registrationIdentifierType ?? null,
      ...(partner.registrationIdentifierType === 'TL'
        ? { schemeAgencyName: partner.authorityName ?? null }
        : partner.registrationIdentifierType === 'PAS'
          ? { schemeAgencyName: partner.passportIssuingCountryCode ?? null }
          : {}),
    };
  }
  return [
    {
      'cbc:RegistrationName': { _text: partner.name ?? null },
      'cbc:CompanyID': companyId,
    },
  ];
}

export interface AeRoutingPartner {
  readonly vat?: string | null;
  readonly countryCode?: string | null;
  readonly routingScheme?: string | null;
  readonly routingEndpoint?: string | null;
}

/**
 * _ubl_add_accounting_supplier_party_tax_scheme_nodes
 * (account_edi_xml_pint_ae.py:113-127): a seller without TRN but with a 0235
 * (UAE TIN) routing identifier exports it as its TIN. Undefined means leave
 * the parent nodes untouched.
 */
export function getAeSupplierTaxSchemeNodes(seller: AeRoutingPartner): XmlNode[] | undefined {
  if (!seller.vat && seller.routingScheme === '0235' && seller.routingEndpoint) {
    return [
      {
        'cbc:CompanyID': { _text: seller.routingEndpoint },
        'cac:TaxScheme': { 'cbc:ID': { _text: 'TIN' } },
      },
    ];
  }
  return undefined;
}

/**
 * _ubl_add_accounting_customer_party_identification_nodes
 * (account_edi_xml_pint_ae.py:129-148): the buyer identifier (IBT-046) is
 * exported for an ISO/IEC 6523 ICD scheme (starting with 0) when the buyer is
 * foreign or has no VAT. Undefined means leave the parent nodes untouched.
 */
export function getAeCustomerPartyIdentificationNodes(
  buyer: AeRoutingPartner,
): XmlNode[] | undefined {
  if (
    buyer.routingEndpoint &&
    buyer.routingScheme &&
    buyer.routingScheme.startsWith('0') &&
    (buyer.countryCode !== 'AE' || !buyer.vat)
  ) {
    return [
      {
        'cbc:ID': {
          _text: buyer.routingEndpoint,
          schemeID: buyer.routingScheme,
        },
      },
    ];
  }
  return undefined;
}

/**
 * _ubl_add_accounting_customer_party_tax_scheme_nodes
 * (account_edi_xml_pint_ae.py:150-159): only the buyer's VAT is a party tax
 * scheme; without one the list is emptied. Undefined means no override.
 */
export function getAeCustomerTaxSchemeNodes(hasVat: boolean): XmlNode[] | undefined {
  return hasVat ? undefined : [];
}

export interface AeAddressPartner {
  readonly countryCode?: string | null;
  readonly stateCode?: string | null;
  readonly stateName?: string | null;
}

/**
 * ibr-128-ae (account_edi_xml_pint_ae.py:8-16, 166-175): an AE state's
 * CountrySubentity is the 3-letter emirate code; an unknown state code keeps
 * its name, and the other countries keep the parent node.
 */
export function getAeCountrySubentity(
  stateCode: string | null | undefined,
  stateName: string | null | undefined,
): string | null {
  const mapped = stateCode ? AE_COUNTRY_SUBENTITY_CODES[stateCode] : undefined;
  return mapped ?? stateName ?? null;
}

/**
 * _ubl_get_partner_address_node override
 * (account_edi_xml_pint_ae.py:161-170): replace CountrySubentity with the
 * emirate code for an AE partner that has a state. The parent (PINT) node is
 * an input, as the base address builder is already ported elsewhere.
 */
export function getAePartnerAddressNode(baseNode: XmlNode, partner: AeAddressPartner): XmlNode {
  const node: XmlNode = { ...baseNode };
  if (partner.countryCode === 'AE' && (partner.stateCode || partner.stateName)) {
    node['cbc:CountrySubentity'] = {
      _text: getAeCountrySubentity(partner.stateCode, partner.stateName),
    };
  }
  return node;
}
