// Checkout address submission: resubmitting the stored identifiers and
// validating the submitted identification.
//
// Source: odoo-old/addons/l10n_es_website_sale_id_type/controllers/main.py:48-98
// (Odoo 20 @ 67611077d3ee).
import { L10N_ES_ID_TYPE_KEYS, esIsIdTypeSelectorKey } from './id-type';
import { esEcommerceIdentificationRequired } from './identification';

export interface CreateOrUpdateAddressFormDataInput {
  /**
   * `partner_sudo.additional_identifiers`; null or undefined means Odoo's
   * empty recordset (no partner).
   */
  readonly partnerAdditionalIdentifiers?: Readonly<Record<string, string>> | null;
  /** The submitted form data. */
  readonly formData: Readonly<Record<string, string>>;
}

/**
 * `_create_or_update_address` (main.py:48-55): when the ID-type selector was
 * submitted, put the partner's other stored identifiers back into the form
 * data with `setdefault` semantics, so `_parse_form_data` cannot drop them just
 * because the selector submits a single identifier.
 *
 * Odoo mutates `form_data`; this port returns a copy and leaves the input
 * untouched.
 */
export function esIdTypeCreateOrUpdateAddressFormData(
  input: CreateOrUpdateAddressFormDataInput,
): Record<string, string> {
  const formData: Record<string, string> = { ...input.formData };
  if (input.partnerAdditionalIdentifiers != null && 'l10n_es_id_type' in formData) {
    for (const [key, value] of Object.entries(input.partnerAdditionalIdentifiers)) {
      if (!(key in formData)) {
        formData[key] = value;
      }
    }
  }
  return formData;
}

/**
 * The English source of the error appended at main.py:92-96. `self.env._` is
 * not ported, so the message is returned untranslated.
 */
export const IDENTIFICATION_REQUIRED_MESSAGE =
  'An identification document is required for this order. Select its type (VAT, foreign ID, passport, residence certificate...) next to the Company field and fill it in.';

export interface ValidateAddressValuesInput {
  /** `address_values['vat']` (main.py:61). */
  readonly vat?: string | null;
  /** `address_values['additional_identifiers']` (main.py:60). */
  readonly additionalIdentifiers?: Readonly<Record<string, string>> | null;
  /** `address_values['country_id']` resolved to a country (main.py:84). */
  readonly countryCode?: string | null;
  /** `country_sudo.country_group_codes` (main.py:86, through res_partner.py:30). */
  readonly countryGroupCodes?: readonly string[] | null;
  /** `address_values['state_id']` resolved to a state (main.py:85). */
  readonly stateCode?: string | null;
  /**
   * The partner's stored identifiers, i.e. `partner_sudo._get_additional_identifier(key)`;
   * null or undefined means Odoo's empty recordset (no partner).
   */
  readonly partnerStoredIdentifiers?: Readonly<Record<string, string>> | null;
  /** `address_type` (main.py:81). */
  readonly addressType: string;
  /** `use_delivery_as_billing` (main.py:81). */
  readonly useDeliveryAsBilling: boolean;
  /** `invalid_fields` returned by super (main.py:75). */
  readonly invalidFields: ReadonlySet<string>;
  /** `missing_fields` returned by super (main.py:75). */
  readonly missingFields: ReadonlySet<string>;
  /** `error_messages` returned by super (main.py:75). */
  readonly errorMessages: readonly string[];
  /** `kwargs.get('l10n_es_id_type')` (main.py:90). */
  readonly l10nEsIdType?: string | null;
  /** `self.env.company.country_code` (main.py:81). */
  readonly companyCountryCode?: string | null;
  /** The order total for `esEcommerceIdentificationRequired` (main.py:86). */
  readonly orderAmountTotal?: number | null;
  /** `self.env.company.l10n_es_simplified_invoice_limit` (main.py:86). */
  readonly simplifiedInvoiceLimit: number;
  /** The result of `esIsEuOssInstalled` (main.py:86). */
  readonly euOssInstalled?: boolean;
}

export interface ValidateAddressValuesResult {
  readonly invalidFields: Set<string>;
  readonly missingFields: Set<string>;
  readonly errorMessages: string[];
  /** The identifiers left for the portal checks after the unchanged ones were popped. */
  readonly submittedIdentifiers: Record<string, string>;
  /** The unchanged identifiers, to put back into `additional_identifiers` after super. */
  readonly unchangedIdentifiers: Record<string, string>;
}

/**
 * `_validate_address_values` (main.py:57-98): require an identifier for the
 * orders where `esEcommerceIdentificationRequired` says a full invoice is
 * issued, flagging the selector's own field when one was submitted.
 *
 * The identifier snapshot is partitioned first (main.py:60-74): identifiers
 * equal to the stored ones (or both empty) are withheld from the portal
 * checks, which pop them while iterating and would otherwise overwrite the
 * whole JSON field, and are restored afterwards (main.py:78-79). The partition
 * is returned instead of super's `address_values` mutations, which are not
 * modelled.
 *
 * Odoo mutates `invalid_fields`, `missing_fields`, `error_messages` and
 * `address_values`; this port returns copies and leaves every input untouched.
 */
export function esIdTypeValidateAddressValues(
  input: ValidateAddressValuesInput,
): ValidateAddressValuesResult {
  const submittedIdentifiers: Record<string, string> = {
    ...(input.additionalIdentifiers ?? {}),
  };
  const hasIdentification =
    Boolean(input.vat) || L10N_ES_ID_TYPE_KEYS.some((key) => submittedIdentifiers[key]);

  const unchangedIdentifiers: Record<string, string> = {};
  if (input.partnerStoredIdentifiers != null) {
    for (const key of Object.keys(submittedIdentifiers)) {
      const value = submittedIdentifiers[key];
      const storedValue = input.partnerStoredIdentifiers[key];
      if (value === storedValue || !(value || storedValue)) {
        unchangedIdentifiers[key] = value;
        delete submittedIdentifiers[key];
      }
    }
  }

  const invalidFields = new Set(input.invalidFields);
  const missingFields = new Set(input.missingFields);
  const errorMessages = [...input.errorMessages];
  const result: ValidateAddressValuesResult = {
    invalidFields,
    missingFields,
    errorMessages,
    submittedIdentifiers,
    unchangedIdentifiers,
  };

  if (
    input.companyCountryCode !== 'ES' ||
    !(input.addressType === 'billing' || input.useDeliveryAsBilling)
  ) {
    return result;
  }
  if (!esEcommerceIdentificationRequired(input)) {
    return result;
  }

  if (!hasIdentification) {
    invalidFields.add(esIsIdTypeSelectorKey(input.l10nEsIdType) ? input.l10nEsIdType : 'vat');
    errorMessages.push(IDENTIFICATION_REQUIRED_MESSAGE);
  }

  return result;
}
