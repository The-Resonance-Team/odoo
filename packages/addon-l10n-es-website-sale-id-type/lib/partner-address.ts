// Billing-address identification checks.
//
// Sources:
// - odoo-old/addons/l10n_es_website_sale_id_type/models/res_partner.py:34-52
// - odoo-old/addons/l10n_es/models/res_partner.py:75-82, for
//   `_l10n_es_has_identification` called at res_partner.py:52
// (Odoo 20 @ 67611077d3ee).
import { L10N_ES_ID_TYPE_KEYS } from './id-type';
import {
  esEcommerceIdentificationRequired,
  type IdentificationRequiredInput,
} from './identification';

/** `vat`, the field name discarded from the mandatory billing fields (res_partner.py:39). */
export const VAT_FIELD = 'vat';

export interface HasIdentificationInput {
  /** `self.has_vat` (l10n_es/models/res_partner.py:82). */
  readonly hasVat: boolean;
  /**
   * `self.additional_identifiers`; the four ES document fields read by
   * `l10n_es_passport`/`l10n_es_foreign_id`/`l10n_es_res_cert`/`l10n_es_other_id`
   * are computed from it (l10n_es/models/res_partner.py:18-69).
   */
  readonly additionalIdentifiers?: Readonly<Record<string, string>> | null;
}

/**
 * `_l10n_es_has_identification` (l10n_es/models/res_partner.py:75-82): a VAT or
 * any alternative ES document identifies the partner, so it is not an
 * anonymous customer just for lacking a VAT.
 */
export function esHasIdentification(input: HasIdentificationInput): boolean {
  const identifiers = input.additionalIdentifiers ?? {};
  return Boolean(input.hasVat || L10N_ES_ID_TYPE_KEYS.some((key) => identifiers[key]));
}

export interface MandatoryBillingAddressFieldsInput {
  /** The field names `super()._get_mandatory_billing_address_fields()` returned (res_partner.py:37). */
  readonly fieldNames: ReadonlySet<string>;
  /** `self.env.company.country_code` (res_partner.py:38). */
  readonly companyCountryCode?: string | null;
}

/**
 * `_get_mandatory_billing_address_fields` (res_partner.py:34-40): for a Spanish
 * company VAT is no longer mandatory on its own, because the ID-type selector
 * accepts any identifier (VAT included).
 *
 * Odoo mutates the set returned by super(); this port copies the input set and
 * returns the result, so the caller's value is left untouched.
 */
export function esIdTypeMandatoryBillingAddressFields(
  input: MandatoryBillingAddressFieldsInput,
): Set<string> {
  const fieldNames = new Set(input.fieldNames);
  if (input.companyCountryCode === 'ES') {
    fieldNames.delete(VAT_FIELD);
  }
  return fieldNames;
}

export interface CheckBillingAddressInput extends IdentificationRequiredInput {
  /** `super()._check_billing_address(**kwargs)` (res_partner.py:44). */
  readonly baseCheck: boolean;
  /** `self.env.company.country_code` (res_partner.py:46). */
  readonly companyCountryCode?: string | null;
  /** `self._l10n_es_has_identification()` (res_partner.py:52); see `esHasIdentification`. */
  readonly hasIdentification: boolean;
}

/**
 * `_check_billing_address` (res_partner.py:42-52): a failed base check stays
 * failed; a Spanish company requires an identifier exactly when
 * `esEcommerceIdentificationRequired` says so, and only then asks for it.
 */
export function esIdTypeCheckBillingAddress(input: CheckBillingAddressInput): boolean {
  if (!input.baseCheck) {
    return false;
  }
  if (input.companyCountryCode !== 'ES') {
    return true;
  }
  if (!esEcommerceIdentificationRequired(input)) {
    return true;
  }
  return input.hasIdentification;
}
