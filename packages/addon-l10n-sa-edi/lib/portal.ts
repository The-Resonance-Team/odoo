// Pure ZATCA portal address validation.
// Source: odoo-old/addons/l10n_sa_edi/controllers/portal.py
//   L10N_SA_COMPANY_SCHEMES       :7
//   _validate_address_values     :27-62
//   _create_or_update_address    :64-78
// The controller/request plumbing is not ported: plain values go in.

/** L10N_SA_COMPANY_SCHEMES (portal.py:7): schemes that make a Saudi partner a company. */
export const L10N_SA_COMPANY_SCHEMES: ReadonlySet<string> = new Set([
  'CRN',
  'MOM',
  'MLS',
  '700',
  'SAG',
  'OTH',
]);

export interface AddressValidationResult {
  readonly invalidFields: ReadonlySet<string>;
  readonly missingFields: ReadonlySet<string>;
  readonly errorMessages: readonly string[];
}

export interface SaAddressValues {
  readonly vat?: string | null;
  readonly countryCode?: string | null;
  readonly l10nSaEdiBuildingNumber?: string | null;
  readonly l10nSaEdiPlotIdentification?: string | null;
  readonly l10nSaEdiAdditionalIdentificationScheme?: string | null;
  readonly l10nSaEdiAdditionalIdentificationNumber?: string | null;
}

/** Field labels of res.partner, English source strings. */
export interface AddressFieldLabels {
  readonly buildingNumber: string;
  readonly plotIdentification: string;
  readonly additionalIdentificationNumber: string;
}

export const DEFAULT_ADDRESS_FIELD_LABELS: AddressFieldLabels = {
  buildingNumber: 'Building Number',
  plotIdentification: 'Secondary Number',
  additionalIdentificationNumber: 'Identification Number (SA)',
};

/**
 * _validate_address_values (portal.py:27-62): only a Saudi billing address
 * (or a delivery used as billing) of a Saudi company is checked. Building and
 * plot numbers are required when a VAT is filled and must be four digits; an
 * identification number is required unless the scheme is TIN. The base
 * controller's own errors are the caller's.
 */
export function validateSaAddressValues(input: {
  readonly addressValues: SaAddressValues;
  readonly isSaCompany: boolean;
  readonly addressType: string;
  readonly useDeliveryAsBilling: boolean;
  readonly countryCode: string | null | undefined;
  readonly labels?: AddressFieldLabels;
}): AddressValidationResult {
  const invalidFields = new Set<string>();
  const missingFields = new Set<string>();
  const errorMessages: string[] = [];
  if (
    !input.isSaCompany ||
    (input.addressType !== 'billing' && !input.useDeliveryAsBilling) ||
    input.countryCode !== 'SA'
  ) {
    return { invalidFields, missingFields, errorMessages };
  }
  const labels = input.labels ?? DEFAULT_ADDRESS_FIELD_LABELS;
  const checks: readonly [string, string | null | undefined, string][] = [
    [
      'l10n_sa_edi_building_number',
      input.addressValues.l10nSaEdiBuildingNumber,
      labels.buildingNumber,
    ],
    [
      'l10n_sa_edi_plot_identification',
      input.addressValues.l10nSaEdiPlotIdentification,
      labels.plotIdentification,
    ],
  ];
  for (const [field, fieldValue, label] of checks) {
    if (!fieldValue && input.addressValues.vat) {
      missingFields.add(field);
      errorMessages.push(`${label} needs to be filled since the VAT is filled`);
      continue;
    }
    if (!/^\d{4}$/.test(fieldValue ?? '')) {
      invalidFields.add(field);
      errorMessages.push(`${label} needs to be four digits`);
    }
  }
  const scheme = input.addressValues.l10nSaEdiAdditionalIdentificationScheme ?? null;
  if (
    scheme !== 'TIN' &&
    scheme !== null &&
    !input.addressValues.l10nSaEdiAdditionalIdentificationNumber
  ) {
    missingFields.add('l10n_sa_edi_additional_identification_number');
    errorMessages.push(
      `${labels.additionalIdentificationNumber} needs to be filled since the Identification Scheme is filled`,
    );
  }
  return { invalidFields, missingFields, errorMessages };
}

/**
 * _create_or_update_address (portal.py:64-78): after a billing write on a
 * Saudi company, a Saudi commercial partner with a number and a company
 * scheme becomes a company, as does any partner with a VAT.
 */
export function isCompanyAfterAddressWrite(input: {
  readonly vat?: string | null;
  readonly countryCode?: string | null;
  readonly isCommercialPartner: boolean;
  readonly identificationNumber?: string | null;
  readonly identificationScheme?: string | null;
}): boolean {
  const candidate =
    input.countryCode === 'SA' &&
    input.isCommercialPartner &&
    Boolean(input.identificationNumber) &&
    L10N_SA_COMPANY_SCHEMES.has(input.identificationScheme ?? '');
  return Boolean(input.vat) || candidate;
}
