// res.partner VIES decisions: when VIES validation applies and what the VAT
// validity requirement becomes.
//
// Source: odoo-old/addons/l10n_eu_account_vies/models/res_partner.py
// (Odoo 20 @ 67611077d3ee) and, for has_vat,
// odoo-old/odoo/addons/base/models/res_partner.py.

/**
 * `has_vat` (odoo/addons/base/models/res_partner.py:942-945): a VAT is usable
 * when it is set and is not one of the placeholder values. The predicate
 * narrows to a non-empty string like the Python truthiness test.
 */
export function hasVat(vat: string | null | undefined): vat is string {
  return Boolean(vat) && vat !== '/' && vat !== 'na' && vat !== 'NA';
}

export interface PerformViesValidationInput {
  /** `partner.vat`. */
  vat: string | null;
  /** `env.company.account_fiscal_country_id.code`, null when the company has no fiscal country. */
  companyFiscalCountryCode: string | null;
  /** `env.company.vat_check_vies`. */
  vatCheckVies: boolean;
}

/**
 * `_compute_perform_vies_validation` (res_partner.py:30-41): VIES applies
 * when the partner has a VAT whose two-letter prefix differs from the
 * company's fiscal country and the company enabled the VIES check. Odoo
 * compares the uppercased prefix with a possibly False country code; null
 * stands for False here. The Boolean field stores the truthiness of the
 * Python expression.
 */
export function performViesValidation(input: PerformViesValidationInput): boolean {
  const { vat, companyFiscalCountryCode, vatCheckVies } = input;
  if (!vat) {
    return false;
  }
  const prefix = vat.slice(0, 2).toUpperCase();
  const differentCountry = companyFiscalCountryCode === null || prefix !== companyFiscalCountryCode;
  return differentCountry && vatCheckVies;
}

export interface VatRequiredValidInput {
  /** `super()._get_vat_required_valid(company)`, which is `self.has_vat` in account. */
  baseVatRequiredValid: boolean;
  /** Whether `company` and `company.country_id` are both set. */
  companyHasCountry: boolean;
  /** `self.with_company(company).perform_vies_validation`. */
  performViesValidation: boolean;
  /** `company.country_id.country_group_codes`; a list of codes, `['']` when the country has no group. */
  companyCountryGroupCodes: readonly string[];
  /** `bool(self.country_id and self.country_id.has_foreign_fiscal_position)`. */
  partnerCountryHasForeignFiscalPosition: boolean;
  /** `self.vies_valid`. */
  viesValid: boolean;
}

/**
 * `_get_vat_required_valid` override (res_partner.py:182-192): when VIES
 * applies and either the company country is in the EU group or the partner
 * country has a foreign fiscal position, the VAT must also be VIES valid.
 * Otherwise the base answer is unchanged.
 */
export function vatRequiredValid(input: VatRequiredValidInput): boolean {
  const viesApplies =
    input.companyHasCountry &&
    input.performViesValidation &&
    (input.companyCountryGroupCodes.includes('EU') || input.partnerCountryHasForeignFiscalPosition);
  return viesApplies ? input.baseVatRequiredValid && input.viesValid : input.baseVatRequiredValid;
}

/**
 * `_commercial_fields` (res_partner.py:26-28): `vies_valid` is a commercial
 * field, so the ORM propagates it from a company to its contacts.
 */
export function viesCommercialFields(baseFields: readonly string[]): string[] {
  return [...baseFields, 'vies_valid'];
}

/** The import context that skips the `vies_valid` compute (res_partner.py:194-205). */
export interface ImportContext {
  import_file?: boolean;
}

/**
 * `create` and `write` (res_partner.py:194-205): during a file import the ORM
 * must not recompute `vies_valid`, so the imported value is kept.
 */
export function shouldResetViesOnImport(context: ImportContext): boolean {
  return Boolean(context.import_file);
}

/** What `_create_contact_parent_company` does to the new company's `vies_valid`. */
export interface ParentCompanyViesPlan {
  /** Call `env.remove_to_compute(field, new_company)` before assigning. */
  removeToCompute: boolean;
  /** Value to assign, or null to leave the company untouched. */
  viesValid: boolean | null;
}

/**
 * `_create_contact_parent_company` (res_partner.py:207-212): a new parent
 * company copies the contact's already validated `vies_valid` without
 * recomputing it. With no new company or an invalid contact the company is
 * left alone.
 */
export function planParentCompanyVies(input: {
  hasNewCompany: boolean;
  partnerViesValid: boolean;
}): ParentCompanyViesPlan {
  if (!input.hasNewCompany || !input.partnerViesValid) {
    return { removeToCompute: false, viesValid: null };
  }
  return { removeToCompute: true, viesValid: true };
}
