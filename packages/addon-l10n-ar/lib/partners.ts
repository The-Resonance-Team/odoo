/**
 * Partner and company helpers of l10n_ar (models/res_partner.py:113-180,
 * models/res_company.py).
 */
import { L10nArError } from './errors';
import { AR_CUIT_AFIP_CODE } from './afip-codes';

/**
 * _get_portal_additional_identifiers_whitelist
 * (models/res_partner.py:117-124): passports for AR companies, and CUIL/DNI
 * for AR partners of an AR company.
 */
export function portalAdditionalIdentifiersWhitelist(input: {
  readonly companyFiscalCountryCode: string | null | undefined;
  readonly countryCode: string | null | undefined;
  readonly whitelist: ReadonlySet<string>;
}): Set<string> {
  const whitelist = new Set(input.whitelist);
  if (input.companyFiscalCountryCode === 'AR') {
    whitelist.add('PASSPORT');
    if (input.countryCode === 'AR') {
      whitelist.add('AR_CUIL');
      whitelist.add('AR_DNI');
    }
  }
  return whitelist;
}

/** _commercial_fields (models/res_partner.py:126-127). */
export function commercialFields(fields: readonly string[]): string[] {
  return [...fields, 'l10n_ar_afip_responsibility_type_id'];
}

/** _get_mandatory_billing_address_fields (models/res_partner.py:164-168). */
export function mandatoryBillingAddressFields(
  companyCountryCode: string | null | undefined,
  fields: ReadonlySet<string>,
): Set<string> {
  const mandatory = new Set(fields);
  if (companyCountryCode === 'AR') mandatory.add('l10n_ar_afip_responsibility_type_id');
  return mandatory;
}

/** _get_frontend_writable_fields (models/res_partner.py:158-162). */
export function frontendWritableFields(fields: ReadonlySet<string>): Set<string> {
  const writable = new Set(fields);
  writable.add('l10n_ar_afip_responsibility_type_id');
  return writable;
}

/**
 * ensure_vat (models/res_partner.py:146-156): the VAT is required for ARCA
 * operations, and only a CUIT-identified partner has one.
 */
export function ensureVat(input: {
  readonly afipCode: string | null | undefined;
  readonly vat: string | null | undefined;
  readonly partnerId: number | string;
  readonly partnerName: string;
}): string {
  if (input.afipCode !== AR_CUIT_AFIP_CODE || !input.vat) {
    throw new L10nArError(
      'vat_required',
      `No VAT configured for partner [${input.partnerId}] ${input.partnerName}`,
    );
  }
  return input.vat;
}

/**
 * _create_parent_from_name (models/res_partner.py:140-144): a company created
 * from a contact's company name inherits the contact's ARCA responsibility.
 */
export function parentResponsibilityFromContact(input: {
  readonly parentExists: boolean;
  readonly contactResponsibility: string | null | undefined;
  readonly parentResponsibility: string | null | undefined;
}): string | null {
  if (input.parentExists && input.contactResponsibility) return input.contactResponsibility;
  return input.parentResponsibility ?? null;
}

/**
 * _get_fpos_validation_functions (models/account_fiscal_position.py:13-19):
 * the AR predicate prepended to the fiscal-position match: a position with
 * responsibility types only matches one of them. Returns null outside an AR
 * company, where only the base predicates apply.
 */
export function fiscalPositionMatchesResponsibility(input: {
  readonly companyCountryCode: string | null | undefined;
  readonly fposResponsibilityXmlids: readonly string[];
  readonly partnerResponsibilityXmlid: string | null | undefined;
}): boolean | null {
  if (input.companyCountryCode !== 'AR') return null;
  if (input.fposResponsibilityXmlids.length === 0) return true;
  return input.fposResponsibilityXmlids.includes(input.partnerResponsibilityXmlid ?? '');
}
