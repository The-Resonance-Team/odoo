// Pure port of the Argentine address-form decisions around the ARCA
// responsibility field that l10n_ar_website_sale's checkout test covers.
//
// Source: odoo-old/addons/l10n_ar/views/portal_address_templates.xml (Odoo 20
// @ 67611077d3ee), lines 4-32, exercised by
// l10n_ar_website_sale/tests/test_l10n_ar_website_sale.py:156-193.
// The HTTP controller, the form submission, partner writes and access rules
// stay in the caller.

export interface ArcaResponsibilityVisibility {
  readonly isUsedAsBilling: boolean;
  /** `res_company.account_fiscal_country_id.code`. */
  readonly fiscalCountryCode: string | null;
}

/**
 * The AR block's `t-if` (:7): the ARCA responsibility select is shown only on
 * a billing address and when the company's fiscal country is Argentina. The
 * checkout test asserts the select is present even when the b2b address
 * fields are disabled.
 */
export function showArcaResponsibility(values: ArcaResponsibilityVisibility): boolean {
  return values.isUsedAsBilling && values.fiscalCountryCode === 'AR';
}

/**
 * The select's class (:16-19): users who can edit commercial fields get a
 * normal select, the others a non-interactive, faded one.
 */
export function arcaResponsibilityClass(canEditCommercialFields: boolean): string {
  return canEditCommercialFields ? 'form-select' : 'pe-none opacity-50 form-select';
}
