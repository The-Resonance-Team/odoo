// Pure portal address decisions for the PoS MyInvois ticket flow.
// Source: odoo-old/addons/l10n_my_edi_pos/controllers/portal.py
// `request`, the searches and the HTTP rendering stay in the caller; the
// controller's form decisions are kept.

/** `_is_malaysian_company` (portal.py:8-10): the company's fiscal country is Malaysia. */
export function isMalaysianCompany(fiscalCountryCode: string | null | undefined): boolean {
  return fiscalCountryCode === 'MY';
}

/**
 * The values added by `_prepare_address_form_values` (portal.py:12-26): the
 * identification types without BRN (companies only, enforced separately) and
 * the industrial classifications. The `env.ref` default and the search are
 * the caller's.
 */
export function portalAddressFormValues(input: {
  readonly identificationTypes: Readonly<Record<string, string>>;
  readonly industrialClassificationIds: readonly number[];
  readonly defaultIndustrialClassificationId: number | null;
}): {
  readonly identificationTypes: Record<string, string>;
  readonly industrialClassificationIds: readonly number[];
  readonly defaultIndustrialClassificationId: number | null;
} {
  const identificationTypes = { ...input.identificationTypes };
  delete identificationTypes.BRN;
  return {
    identificationTypes,
    industrialClassificationIds: input.industrialClassificationIds,
    defaultIndustrialClassificationId: input.defaultIndustrialClassificationId,
  };
}

export interface PortalAddressValues {
  vat?: string | null;
  l10n_my_edi_malaysian_tin?: string | null;
  l10n_my_identification_type?: string | null;
  l10n_my_identification_number?: string | null;
  [field: string]: unknown;
}

/**
 * `_parse_form_data` (portal.py:28-53): MyInvois requires a VAT, an
 * identification number and type, with placeholders for some cases. For a
 * person, the VAT field is the TIN for non-Malaysian contacts, a missing VAT
 * becomes the general public TIN when an identification number exists, and a
 * missing identification number becomes '000000000000' when a VAT exists in
 * Malaysia. Companies always get the BRN type and, outside Malaysia, a
 * placeholder identification number.
 *
 * Odoo indexes `address_values['l10n_my_identification_number']` directly in
 * the company branch; a missing key is read as empty here instead of raising
 * KeyError.
 */
export function parsePortalAddressFormData(input: {
  readonly companyType?: string | null;
  readonly countryCode?: string | null;
  readonly addressValues: PortalAddressValues;
}): PortalAddressValues {
  const addressValues: PortalAddressValues = { ...input.addressValues };
  const isMyUser = input.countryCode === 'MY';

  if (input.companyType === 'person') {
    const vatType = isMyUser ? 'vat' : 'l10n_my_edi_malaysian_tin';
    if (!addressValues[vatType] && addressValues.l10n_my_identification_number) {
      addressValues[vatType] = 'EI00000000010';
    }
    if (!addressValues.l10n_my_identification_number && addressValues[vatType] && isMyUser) {
      addressValues.l10n_my_identification_number = '000000000000';
    }
  }

  if (input.companyType === 'company') {
    addressValues.l10n_my_identification_type = 'BRN';
    if (!isMyUser && !addressValues.l10n_my_identification_number) {
      addressValues.l10n_my_identification_number = '000000000000';
    }
  }
  return addressValues;
}

export interface PortalAddressValidation {
  readonly invalidFields: Set<string>;
  readonly missingFields: Set<string>;
  readonly errorMessages: string[];
}

export interface PortalAddressValidationInput {
  readonly addressValues: PortalAddressValues;
  /** `request.params.get('company_type')` in Odoo. */
  readonly companyType?: string | null;
  readonly isMyUser: boolean;
  readonly base: PortalAddressValidation;
}

/**
 * `_validate_address_values` (portal.py:55-115): BRN and the main types have a
 * maximum length; persons need an identification number or a TIN in Malaysia,
 * and a passport outside; companies need a BRN and TIN in Malaysia, and a
 * Malaysian TIN outside. Messages are Odoo's English source strings.
 */
export function validatePortalAddressValues(
  input: PortalAddressValidationInput,
): PortalAddressValidation {
  const invalidFields = new Set(input.base.invalidFields);
  const missingFields = new Set(input.base.missingFields);
  const errorMessages = [...input.base.errorMessages];
  const addressValues = input.addressValues;

  const idNumber = addressValues.l10n_my_identification_number;
  const idType = addressValues.l10n_my_identification_type;

  const validateRequiredFields = (fields: readonly string[], message: string) => {
    const missing = fields.filter((field) => !addressValues[field]);
    if (missing.length > 0) {
      for (const field of missing) {
        missingFields.add(field);
      }
      errorMessages.push(message);
    }
  };

  if (
    idNumber &&
    ((['NRIC', 'ARMY', 'PASSPORT'].includes(idType ?? '') && String(idNumber).length > 12) ||
      (idType === 'BRN' && String(idNumber).length > 20))
  ) {
    missingFields.add('l10n_my_identification_number');
    errorMessages.push('Please add a valid identification number');
  }

  if (input.companyType === 'person') {
    if (input.isMyUser) {
      if (!idNumber && !addressValues.vat) {
        validateRequiredFields(
          ['l10n_my_identification_number', 'vat'],
          'Please provide at least an Identification Number or a TIN (Income Tax Number) to issue an invoice',
        );
      }
    } else if (!idNumber || idType !== 'PASSPORT') {
      errorMessages.push('Some fields are missing or have wrong values');
      if (!idNumber) {
        missingFields.add('l10n_my_identification_number');
      }
      if (idType !== 'PASSPORT') {
        missingFields.add('l10n_my_identification_type');
      }
    }
  } else if (input.companyType === 'company') {
    if (input.isMyUser) {
      validateRequiredFields(
        ['l10n_my_identification_number', 'vat'],
        'Please enter your Business Registration Number (BRN) and TIN (Income Tax Number) to proceed.',
      );
    } else {
      validateRequiredFields(
        ['l10n_my_edi_malaysian_tin'],
        'Malaysian VAT is required to process invoice',
      );
    }
  }

  return { invalidFields, missingFields, errorMessages };
}
