// GST registration, treatment and tax-activation decisions of Odoo 20's
// l10n_in (l10n_in/models/company.py, res_partner.py and account_invoice.py).
// Recordsets, searches and writes are not ported: the caller supplies plain
// values and applies the returned plan.

/** The `l10n_in_gst_treatment` selection, in Odoo's order (res_partner.py:21-32, account_invoice.py:29-41). */
export const GST_TREATMENTS = [
  { value: 'regular', label: 'Registered Business - Regular' },
  { value: 'composition', label: 'Registered Business - Composition' },
  { value: 'unregistered', label: 'Unregistered Business' },
  { value: 'consumer', label: 'Consumer' },
  { value: 'overseas', label: 'Overseas' },
  { value: 'special_economic_zone', label: 'Special Economic Zone' },
  { value: 'deemed_export', label: 'Deemed Export' },
  { value: 'uin_holders', label: 'UIN Holders' },
] as const;

export type GstTreatment = (typeof GST_TREATMENTS)[number]['value'];

/** Treatments considered B2B by `_l10n_in_get_b2b_gst_treatments` (account_invoice.py:566-568). */
export const B2B_GST_TREATMENTS = [
  'regular',
  'composition',
  'deemed_export',
  'uin_holders',
  'special_economic_zone',
] as const;

/** Commercial fields added to the partner propagation list (res_partner.py:236-238). */
export const COMMERCIAL_FIELDS_EXTENSION = [
  'l10n_in_gst_treatment',
  'l10n_in_pan_entity_id',
  'l10n_in_tan',
] as const;

/** GST tax-group XML ids read by `_get_gst_group_refs` (company.py:84-95). */
export const GST_GROUP_REFS = [
  'sgst_group',
  'cgst_group',
  'igst_group',
  'cess_group',
  'gst_group',
  'exempt_group',
  'nil_rated_group',
  'non_gst_supplies_group',
] as const;

/** The `l10n_in_gst_registration_type` selection (company.py:52-58). */
export const GST_REGISTRATION_TYPES = [
  { value: 'regular', label: 'Regular Scheme' },
  { value: 'composition', label: 'Composition Scheme' },
] as const;

export type GstRegistrationType = (typeof GST_REGISTRATION_TYPES)[number]['value'];

/** The `l10n_in_composition_tax_rate` selection (company.py:59-67). */
export const COMPOSITION_TAX_RATES = [
  { value: '1', label: '1% for Manufacturers and Traders' },
  { value: '5', label: '5% for Restaurants' },
  { value: '6', label: '6% for Service Providers' },
] as const;

/**
 * The GST treatment chosen for a partner (account_invoice.py:101-112): the
 * partner's own treatment, else `overseas` for a foreign country, else
 * `regular` for a valid GSTIN and `consumer` otherwise. A missing country falls
 * through to the VAT test, exactly like Odoo's `partner.country_id and ...`.
 */
export function computeGstTreatment(input: {
  readonly partnerTreatment: GstTreatment | null | undefined;
  readonly partnerCountryCode: string | null | undefined;
  readonly vat: string | null | undefined;
  readonly checkVat: (vat: string | null | undefined) => boolean;
}): GstTreatment {
  if (input.partnerTreatment) return input.partnerTreatment;
  if (input.partnerCountryCode && input.partnerCountryCode !== 'IN') return 'overseas';
  return input.checkVat(input.vat) ? 'regular' : 'consumer';
}

/**
 * The invoice-level treatment compute (account_invoice.py:101-112): only an
 * Indian draft move is recomputed; null means Odoo leaves the field untouched.
 */
export function computeMoveGstTreatment(input: {
  readonly countryCode: string | null;
  readonly state: string;
  readonly partnerTreatment: GstTreatment | null | undefined;
  readonly partnerCountryCode: string | null | undefined;
  readonly vat: string | null | undefined;
  readonly checkVat: (vat: string | null | undefined) => boolean;
}): GstTreatment | null {
  if (input.countryCode !== 'IN' || input.state !== 'draft') return null;
  return computeGstTreatment(input);
}

/**
 * Whether a tax is a "no ITC" purchase tax, identified by the `ir.model.data`
 * name `${companyId}_%_purchase_%_composition` searched in
 * `_update_l10n_in_gst_taxes` (company.py:224-228). SQL LIKE is modelled with
 * `.*` between the literal parts.
 */
export function isNoItcTaxName(name: string, companyId: number | bigint): boolean {
  const pattern = new RegExp(`^${String(companyId)}_.*_purchase_.*_composition$`);
  return pattern.test(name);
}

/** One GST tax as the activation plan needs it. */
export interface GstTaxActivation {
  readonly id: number;
  readonly typeTaxUse: 'sale' | 'purchase' | 'none';
  readonly reverseCharge: boolean;
  readonly taxType: 'gst' | 'tcs' | 'tds' | 'nil_rated' | 'exempt' | 'non_gst' | null;
  /** `ir.model.data` says this is a `${companyId}_%_purchase_%_composition` tax. */
  readonly isNoItc: boolean;
  readonly childrenTaxIds: readonly number[];
}

const ZERO_RATE_TYPES = new Set(['nil_rated', 'exempt', 'non_gst']);

/**
 * `_update_l10n_in_gst_taxes` (company.py:207-248) as a plan over the taxes of
 * the GST groups. Regular keeps every non-no-ITC tax; composition keeps
 * reverse-charge purchases, no-ITC taxes and 0% taxes; unregistered (a null
 * type) keeps no-ITC taxes and purchase-side 0% taxes. Direct children of a
 * kept tax are kept with it (Odoo's `|= children_tax_ids`).
 */
export function planGstTaxActivation(input: {
  readonly registrationType: GstRegistrationType | null;
  readonly taxes: readonly GstTaxActivation[];
}): { readonly activate: readonly number[]; readonly deactivate: readonly number[] } {
  const keep = (tax: GstTaxActivation): boolean => {
    if (input.registrationType === 'regular') return !tax.isNoItc;
    if (input.registrationType === 'composition') {
      return (
        (tax.typeTaxUse === 'purchase' && tax.reverseCharge) ||
        tax.isNoItc ||
        (tax.taxType !== null && ZERO_RATE_TYPES.has(tax.taxType))
      );
    }
    return (
      tax.isNoItc ||
      (tax.typeTaxUse === 'purchase' && tax.taxType !== null && ZERO_RATE_TYPES.has(tax.taxType))
    );
  };
  const kept = input.taxes.filter(keep);
  const keptIds = new Set(kept.map((tax) => tax.id));
  const byId = new Map(input.taxes.map((tax) => [tax.id, tax]));
  const activate: number[] = kept.map((tax) => tax.id);
  for (const tax of kept) {
    for (const childId of tax.childrenTaxIds) {
      const child = byId.get(childId);
      if (child && !keptIds.has(childId)) {
        keptIds.add(childId);
        activate.push(childId);
      }
    }
  }
  return {
    activate,
    deactivate: input.taxes.filter((tax) => !keptIds.has(tax.id)).map((tax) => tax.id),
  };
}

/**
 * `_update_l10n_in_gst_registration_type` (company.py:190-194): for an Indian
 * company with a VAT, no registration type yet and a company of the current
 * user, the type becomes `regular` when the GSTIN is valid, else null
 * (Odoo writes False). `undefined` means the field is left unchanged.
 */
export function gstRegistrationTypeFromVat(input: {
  readonly countryCode: string | null;
  readonly vat: string | null | undefined;
  readonly currentType: GstRegistrationType | null;
  readonly companyInUserCompanies: boolean;
  readonly vatValid: boolean;
}): GstRegistrationType | null | undefined {
  if (
    input.countryCode !== 'IN' ||
    !input.vat ||
    input.currentType ||
    !input.companyInUserCompanies
  ) {
    return undefined;
  }
  return input.vatValid ? 'regular' : null;
}

/**
 * Default sale/purchase taxes set on a registration-type change
 * (company.py:111-127): regular picks SGST 5% sale and purchase, composition
 * clears the sale tax and picks the 5% no-ITC purchase tax, anything else
 * clears both.
 */
export function defaultTaxesForRegistrationType(type: GstRegistrationType | null): {
  readonly saleTaxXmlid: string | null;
  readonly purchaseTaxXmlid: string | null;
} {
  if (type === 'regular')
    return { saleTaxXmlid: 'sgst_sale_5', purchaseTaxXmlid: 'sgst_purchase_5' };
  if (type === 'composition') {
    return { saleTaxXmlid: null, purchaseTaxXmlid: 'sgst_purchase_5_composition' };
  }
  return { saleTaxXmlid: null, purchaseTaxXmlid: null };
}

/**
 * `_compute_l10n_in_hsn_code_digit` (company.py:152-159): '4' for an Indian
 * company with a VAT, else null.
 */
export function hsnCodeDigit(input: {
  readonly countryCode: string | null;
  readonly hasVat: boolean;
}): '4' | null {
  return input.countryCode === 'IN' && input.hasVat ? '4' : null;
}

/**
 * `_compute_force_restrictive_audit_trail` (company.py:128-134): an Indian
 * company forces the audit trail when accounting entries exist. Null means the
 * field keeps the value computed by the standard module.
 */
export function forceRestrictiveAuditTrail(input: {
  readonly countryCode: string | null;
  readonly existingAccounting: boolean;
}): boolean | null {
  return input.countryCode === 'IN' ? input.existingAccounting : null;
}

/** `_compute_qr_code` (company.py:96-102): an Indian company shows a QR code when it has a UPI id. */
export function qrCodeFlag(input: {
  readonly countryCode: string | null;
  readonly upiId: string | null | undefined;
}): boolean | null {
  return input.countryCode === 'IN' ? Boolean(input.upiId) : null;
}

/** `l10n_in_is_gst_registered_enabled`: any registration type means GST is registered. */
export function gstRegisteredEnabled(registrationType: GstRegistrationType | null): boolean {
  return Boolean(registrationType);
}
