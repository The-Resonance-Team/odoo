// Pure party and address node values for PoS consolidated MyInvois invoices.
// Source: odoo-old/addons/l10n_my_edi_pos/models/account_edi_xml_ubl_my.py
// Recordsets are reduced to plain snapshots; the XML serializer is the
// caller's, so omitted nodes are null values here.

import {
  countryCodeToAlpha3,
  formatPhoneNumber,
  getTinForMyinvois,
  type PartyRole,
} from '@odoo/addon-l10n-my-edi';

export interface ConsolidatedAddressSnapshot {
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly stateName?: string | null;
  readonly stateCode?: string | null;
  readonly countryCode?: string | null;
  readonly countryName?: string | null;
}

export interface ConsolidatedAddressNode {
  readonly 'cac:AddressLine': readonly {
    readonly 'cbc:Line': { readonly _text: string | null };
  }[];
  readonly 'cbc:CityName': { readonly _text: string | null };
  readonly 'cbc:PostalZone': { readonly _text: string | null };
  readonly 'cbc:CountrySubentity': { readonly _text: string | null };
  readonly 'cbc:CountrySubentityCode': { readonly _text: string };
  readonly 'cac:Country': {
    readonly 'cbc:IdentificationCode': {
      readonly listID: 'ISO3166-1';
      readonly listAgencyID: '6';
      readonly _text: string | null;
    };
    readonly 'cbc:Name': { readonly _text: string | null };
  };
}

/**
 * The subentity code of `_get_address_node` (account_edi_xml_ubl_my.py:347-351):
 * the state code without its country prefix. Unlike the base address node,
 * there is no General Public '17' fallback here.
 */
export function posCountrySubentityCode(partner: ConsolidatedAddressSnapshot): string {
  let subentityCode = partner.stateCode || '';
  if (partner.countryCode && subentityCode.includes(`${partner.countryCode}-`)) {
    subentityCode = subentityCode.split('-')[1];
  }
  return subentityCode;
}

/**
 * `_get_address_node` (account_edi_xml_ubl_my.py:341-370): the address node of
 * a partner (or partner bank), with the country mapped to its ISO alpha-3
 * code. The non-consolidated branch delegates to the base builder and is not
 * modelled here.
 */
export function consolidatedAddressNode(
  partner: ConsolidatedAddressSnapshot,
): ConsolidatedAddressNode {
  return {
    'cac:AddressLine': [
      { 'cbc:Line': { _text: partner.street || null } },
      { 'cbc:Line': { _text: partner.street2 || null } },
    ],
    'cbc:CityName': { _text: partner.city || null },
    'cbc:PostalZone': { _text: partner.zip || null },
    'cbc:CountrySubentity': { _text: partner.stateName || null },
    'cbc:CountrySubentityCode': { _text: posCountrySubentityCode(partner) },
    'cac:Country': {
      'cbc:IdentificationCode': {
        listID: 'ISO3166-1',
        listAgencyID: '6',
        _text: countryCodeToAlpha3(partner.countryCode) ?? null,
      },
      'cbc:Name': { _text: partner.countryName || null },
    },
  };
}

export interface ConsolidatedPartySnapshot {
  readonly id: number;
  readonly name: string;
  readonly displayName: string;
  readonly phone?: string | null;
  readonly email?: string | null;
  readonly malaysianTin?: string | null;
  readonly vat?: string | null;
  readonly identificationType?: string | null;
  readonly identificationNumber?: string | null;
  readonly sstRegistrationNumber?: string | null;
  readonly ttxRegistrationNumber?: string | null;
  readonly industrialClassification?: {
    readonly code?: string | null;
    readonly name?: string | null;
  } | null;
  readonly address: ConsolidatedAddressSnapshot;
  readonly commercialPartner: ConsolidatedAddressSnapshot & {
    readonly name: string;
    readonly vat?: string | null;
  };
}

export interface ConsolidatedPartyIdentification {
  readonly 'cbc:ID': { readonly _text: string | null; readonly schemeID: string };
}

export interface ConsolidatedPartyNode {
  readonly 'cac:PartyIdentification': ConsolidatedPartyIdentification[];
  readonly 'cbc:IndustryClassificationCode': {
    readonly _text: string | null;
    readonly name: string | null;
  } | null;
  readonly 'cac:PartyName': { readonly 'cbc:Name': { readonly _text: string } };
  readonly 'cac:PostalAddress': ConsolidatedAddressNode;
  readonly 'cac:PartyTaxScheme': {
    readonly 'cbc:RegistrationName': { readonly _text: string };
    readonly 'cbc:CompanyID': { readonly _text: string | null };
    readonly 'cac:RegistrationAddress': ConsolidatedAddressNode;
    readonly 'cac:TaxScheme': { readonly 'cbc:ID': { readonly _text: 'VAT' } };
  };
  readonly 'cac:PartyLegalEntity': {
    readonly 'cbc:RegistrationName': { readonly _text: string };
    readonly 'cbc:CompanyID': { readonly _text: string | null };
    readonly 'cac:RegistrationAddress': ConsolidatedAddressNode;
  };
  readonly 'cac:Contact': {
    readonly 'cbc:ID': { readonly _text: number };
    readonly 'cbc:Name': { readonly _text: string };
    readonly 'cbc:Telephone': { readonly _text: string };
    readonly 'cbc:ElectronicMail': { readonly _text: string | null };
  };
}

/**
 * `_get_consolidated_invoice_party_node` (account_edi_xml_ubl_my.py:271-339):
 * the TIN, identification, SST and TTX ids (TTX for both roles here, and SST
 * does not require an identification number), the supplier-only industry
 * classification, the party name, the postal address, and the tax/legal
 * registration of the commercial partner with its own address.
 */
export function consolidatedPartyNode(input: {
  readonly partner: ConsolidatedPartySnapshot;
  readonly role: PartyRole;
}): ConsolidatedPartyNode {
  const { partner } = input;
  const commercialPartner = partner.commercialPartner;

  const partyIdentifications: ConsolidatedPartyIdentification[] = [
    {
      'cbc:ID': {
        _text: getTinForMyinvois(partner),
        schemeID: 'TIN',
      },
    },
  ];
  if (partner.identificationType && partner.identificationNumber) {
    partyIdentifications.push({
      'cbc:ID': {
        _text: partner.identificationNumber,
        schemeID: partner.identificationType,
      },
    });
  }
  if (partner.sstRegistrationNumber) {
    partyIdentifications.push({
      'cbc:ID': { _text: partner.sstRegistrationNumber, schemeID: 'SST' },
    });
  }
  if (partner.ttxRegistrationNumber) {
    partyIdentifications.push({
      'cbc:ID': { _text: partner.ttxRegistrationNumber, schemeID: 'TTX' },
    });
  }

  return {
    'cac:PartyIdentification': partyIdentifications,
    'cbc:IndustryClassificationCode':
      input.role === 'supplier'
        ? {
            _text: partner.industrialClassification?.code ?? null,
            name: partner.industrialClassification?.name ?? null,
          }
        : null,
    'cac:PartyName': { 'cbc:Name': { _text: partner.displayName } },
    'cac:PostalAddress': consolidatedAddressNode(partner.address),
    'cac:PartyTaxScheme': {
      'cbc:RegistrationName': { _text: commercialPartner.name },
      'cbc:CompanyID': { _text: commercialPartner.vat ?? null },
      'cac:RegistrationAddress': consolidatedAddressNode(commercialPartner),
      'cac:TaxScheme': { 'cbc:ID': { _text: 'VAT' } },
    },
    'cac:PartyLegalEntity': {
      'cbc:RegistrationName': { _text: commercialPartner.name },
      'cbc:CompanyID': { _text: commercialPartner.vat ?? null },
      'cac:RegistrationAddress': consolidatedAddressNode(commercialPartner),
    },
    'cac:Contact': {
      'cbc:ID': { _text: partner.id },
      'cbc:Name': { _text: partner.name },
      'cbc:Telephone': { _text: formatPhoneNumber(partner.phone) },
      'cbc:ElectronicMail': { _text: partner.email ?? null },
    },
  };
}
