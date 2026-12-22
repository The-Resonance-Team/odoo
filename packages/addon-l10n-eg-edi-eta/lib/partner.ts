// Port of the Egyptian partner validators and of the ETA address payload.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/res_partner.py:6-33 and
// odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:654-673.

export type EtaPartnerTaxType = 'B' | 'P' | 'F';

export interface EtaTaxTypePartner {
  /** `commercial_partner_id.country_id.code`. */
  readonly countryCode: string | null | undefined;
  /** `commercial_partner_id.is_company`. */
  readonly isCompany: boolean;
}

/**
 * `_l10n_eg_get_partner_tax_type` (res_partner.py:24-29): the issuer is a
 * business, an Egyptian commercial partner is a business or a person, and a
 * foreign one is 'F'.
 */
export function etaPartnerTaxType(partner: EtaTaxTypePartner, issuer = false): EtaPartnerTaxType {
  if (issuer) return 'B';
  if (partner.countryCode === 'EG') return partner.isCompany ? 'B' : 'P';
  return 'F';
}

export interface EtaAddressPartner {
  readonly name: string;
  readonly street?: string | null;
  readonly street2?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly stateName?: string | null;
  readonly countryCode?: string | null;
  readonly buildingNo?: string | null;
  readonly vat?: string | null;
  /** `commercial_partner_id.country_id.code`, for the tax type. */
  readonly commercialCountryCode?: string | null;
  /** `commercial_partner_id.is_company`, for the tax type. */
  readonly commercialIsCompany?: boolean;
}

export interface EtaAddressData {
  readonly address: {
    readonly country: string | null;
    readonly governate: string;
    readonly regionCity: string;
    readonly street: string;
    readonly buildingNumber: string;
    readonly postalCode: string;
    readonly branchID?: string;
  };
  readonly name: string;
  readonly type: string;
  readonly id?: string;
}

/**
 * `_l10n_eg_eta_prepare_address_data` (account_move.py:654-673): the issuer
 * payload carries the journal branch and its branch identifier; the receiver
 * carries the invoice partner. Individuals ('P') have no `id`; everyone else
 * sends the VAT number (empty when unset). An unset country is null where
 * Odoo's False serializes as false.
 */
export function prepareEtaAddressData(
  partner: EtaAddressPartner,
  options: { readonly issuer?: boolean; readonly branchIdentifier?: string | null } = {},
): EtaAddressData {
  const issuer = options.issuer ?? false;
  const address: EtaAddressData['address'] = {
    country: partner.countryCode ?? null,
    governate: partner.stateName || '',
    regionCity: partner.city || '',
    street: [partner.street, partner.street2]
      .filter((part): part is string => Boolean(part))
      .join(' '),
    buildingNumber: partner.buildingNo || '',
    postalCode: partner.zip || '',
    ...(issuer ? { branchID: options.branchIdentifier || '' } : {}),
  };
  const taxType = etaPartnerTaxType(
    {
      countryCode: partner.commercialCountryCode ?? partner.countryCode,
      isCompany: partner.commercialIsCompany ?? false,
    },
    issuer,
  );
  return {
    address,
    name: partner.name,
    type: taxType,
    ...(taxType !== 'P' ? { id: partner.vat || '' } : {}),
  };
}

export interface EtaMissingAddressInput {
  readonly street?: string | null;
  readonly city?: string | null;
  readonly countryCode?: string | null;
  readonly buildingNo?: string | null;
  readonly vat?: string | null;
  /** `commercial_partner_id.country_id.code`, for the tax type. */
  readonly commercialCountryCode?: string | null;
  readonly commercialIsCompany?: boolean;
  /** `_get_additional_identifier('EG_NIN')` for an individual. */
  readonly additionalIdentifier?: string | null;
  /** The invoice being checked, when there is one. */
  readonly invoiceAmountTotal?: number | null;
  /** `company._get_invoicing_threshold()`, 150000 by default. */
  readonly invoicingThreshold?: number;
}

/**
 * `_check_l10n_eg_missing_address_data` (res_partner.py:14-22): true when
 * address data is missing. Street, city and country are always required, the
 * building number too for an Egyptian partner. A business or foreign partner
 * (or an individual invoice at or above the invoicing threshold) also needs a
 * VAT number, or the individual's national identifier.
 *
 * Odoo returns the identifier value on the individual branch, so the result
 * is inverted there (a present identifier reports missing). The quirk is
 * preserved: callers get Odoo's exact decision, not a corrected one.
 */
export function hasEtaMissingAddressData(
  partner: EtaMissingAddressInput,
  options: { readonly issuer?: boolean; readonly isInvoice?: boolean } = {},
): boolean {
  const values: (string | null | undefined)[] = [partner.street, partner.city, partner.countryCode];
  if (partner.countryCode === 'EG' && !partner.buildingNo) values.push(partner.buildingNo);

  const partnerType = etaPartnerTaxType(
    {
      countryCode: partner.commercialCountryCode ?? partner.countryCode,
      isCompany: partner.commercialIsCompany ?? false,
    },
    options.issuer,
  );
  const invoice = options.isInvoice ?? false;
  const amountTotal = partner.invoiceAmountTotal ?? 0;
  const threshold = partner.invoicingThreshold ?? 150000;
  if (partnerType !== 'P' || (invoice && amountTotal >= threshold)) {
    if (partnerType === 'P') {
      return values.every(Boolean) && Boolean(partner.additionalIdentifier);
    }
    values.push(partner.vat);
  }
  return values.some((value) => !value);
}

/** `_get_invoicing_threshold` default (res_company.py:22-23). */
export const ETA_DEFAULT_INVOICING_THRESHOLD = 150000;
