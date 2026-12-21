// Pure Thailand partner helpers.
//
// Source: odoo-old/addons/l10n_th/models/res_partner.py (Odoo 20 @
// 67611077d3ee). ORM fields, computes and the additional-identifier store
// stay in the caller; these functions decide the values.

/** l10n_th_title selection (:15-21). */
export const TH_PARTNER_TITLES: readonly (readonly [string, string])[] = [
  ['khun', 'Khun'],
  ['mr', 'Mr.'],
  ['ms', 'Ms.'],
  ['mrs', 'Mrs.'],
];

/** l10n_th_company_type selection (:22-30). */
export const TH_COMPANY_TYPES: readonly (readonly [string, string])[] = [
  ['company_ltd', 'Company Limited'],
  ['pub_company_ltd', 'Public Company Limited'],
  ['ltd_partner', 'Limited Partnership'],
  ['foundation', 'Foundation'],
  ['asso', 'Association'],
  ['joint_venture', 'Joint Venture'],
  ['others', 'Others'],
];

export interface ThPartnerIdentity {
  /** `country_code` (country_id.code). */
  readonly countryCode: string | null;
  readonly vat: string | null;
  /** The value computed by the base `_compute_is_company`. */
  readonly isCompany: boolean;
}

/**
 * `_compute_is_company` (:32-37): a Thai partner whose VAT does not start
 * with '0' is an individual (a citizen ID is not a company Tax ID). A Thai
 * partner without a VAT also becomes an individual, because `(vat or '')`
 * does not start with '0'. Every other partner keeps the base value.
 */
export function computeIsCompanyTh(partner: ThPartnerIdentity): boolean {
  if (partner.countryCode === 'TH' && !(partner.vat ?? '').startsWith('0')) {
    return false;
  }
  return partner.isCompany;
}

export interface ThBranchInput {
  readonly isCompany: boolean;
  readonly countryCode: string | null;
  /** `_get_additional_identifier('TH_BRANCH_CODE')`. */
  readonly branchCode: string | null;
}

/**
 * `_compute_l10n_th_branch_name` (:39-47): only Thai companies have a branch
 * label; '00000' (and no code) is the headquarter. The English source string
 * is returned; the `_(...)` translation wrapper is not ported.
 */
export function computeThBranchName(input: ThBranchInput): string {
  if (!input.isCompany || input.countryCode !== 'TH') {
    return '';
  }
  return input.branchCode && input.branchCode !== '00000'
    ? `Branch ${input.branchCode}`
    : 'Headquarter';
}

/**
 * `_compute_l10n_th_address_no_country` (:49-58): for a Thai address the
 * country is the last ', '-separated part of `address_inline`, so it is
 * dropped; any other address keeps the full inline address.
 */
export function computeThAddressNoCountry(
  addressInline: string,
  countryCode: string | null,
): string {
  if (countryCode !== 'TH') {
    return addressInline;
  }
  return addressInline.split(', ').slice(0, -1).join(', ');
}

export interface ThCommercialPartnerIdentity {
  readonly countryCode: string | null;
  readonly isCompany: boolean;
}

/**
 * `_get_vat_required_valid` (:60-67): the base result (`has_vat`) is
 * narrowed for a Thai commercial partner: only companies satisfy a fiscal
 * position that requires a Tax ID. Individuals keep their citizen ID but do
 * not match the company positions.
 */
export function thVatRequiredValid(
  superValid: boolean,
  commercialPartner: ThCommercialPartnerIdentity,
): boolean {
  if (superValid && commercialPartner.countryCode === 'TH') {
    return superValid && commercialPartner.isCompany;
  }
  return superValid;
}
