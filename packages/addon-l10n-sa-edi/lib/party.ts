// Pure ZATCA party and address node values.
// Source: odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py
//   _get_party_node  :82-125
//   _get_address_node :127-146
// The identification number and scheme are in lib/tax-id.ts.

import type { PartnerRef } from './refs';

export interface AddressNode {
  readonly streetName: string | null | undefined;
  readonly buildingNumber: string;
  readonly plotIdentification: string;
  readonly citySubdivisionName: string | null | undefined;
  readonly cityName: string | null | undefined;
  readonly postalZone: string | null | undefined;
  readonly countrySubentity: string | null | undefined;
  readonly countrySubentityCode: string | null | undefined;
  readonly addressLine: null;
  readonly country: {
    readonly identificationCode: string | null | undefined;
    readonly name: string | null | undefined;
  };
}

/**
 * _get_address_node (zatca_ubl_mixin.py:127-146): the building and plot
 * numbers are only read on a res.partner record, empty for any other model.
 */
export function addressNode(partner: PartnerRef, isResPartner = true): AddressNode {
  return {
    streetName: partner.street,
    buildingNumber: isResPartner ? (partner.l10nSaEdiBuildingNumber ?? '') : '',
    plotIdentification: isResPartner ? (partner.l10nSaEdiPlotIdentification ?? '') : '',
    citySubdivisionName: partner.street2,
    cityName: partner.city,
    postalZone: partner.zip,
    countrySubentity: partner.stateName,
    countrySubentityCode: partner.stateCode,
    addressLine: null,
    country: {
      identificationCode: partner.countryCode,
      name: partner.countryName,
    },
  };
}

/**
 * _get_party_node (zatca_ubl_mixin.py:82-125): the PartyTaxScheme node exists
 * for a supplier, or a Saudi customer, with a real VAT (BR-KSA-46).
 */
export function partyTaxSchemeRequired(input: {
  readonly role: 'customer' | 'supplier' | string;
  readonly partnerCountryCode?: string | null;
  readonly vat?: string | null;
}): boolean {
  return (
    (input.role !== 'customer' || input.partnerCountryCode === 'SA') &&
    Boolean(input.vat) &&
    input.vat !== '/'
  );
}

/** `cac:PartyName` (zatca_ubl_mixin.py:94-96): the partner display name. */
export function partyNameNode(partner: PartnerRef): { readonly name: string | null | undefined } {
  return { name: partner.displayName };
}

export interface ContactNode {
  readonly id: number | null | undefined;
  readonly name: string | null | undefined;
  readonly telephone: string | null;
  readonly electronicMail: string | null | undefined;
}

/**
 * `cac:Contact` (zatca_ubl_mixin.py:114-122): the phone keeps only digits and
 * a leading plus, no phone stays null.
 */
export function contactNode(partner: PartnerRef): ContactNode {
  return {
    id: partner.id,
    name: partner.name,
    telephone: partner.phone ? partner.phone.replace(/[^+\d]/g, '') : null,
    electronicMail: partner.email,
  };
}
