// Pure port of the Hungarian VAT and bank-account helpers of Odoo 20.
// Source: odoo-old/addons/l10n_hu_edi/models/account_move.py:325-462 (regexes),
//   :822-834 (get_vat_data), :836-841 (format_bank_account_number),
//   odoo-old/addons/l10n_hu_edi/models/res_partner.py:16-38,46-50,
//   odoo-old/addons/l10n_hu_edi/data/template_invoice.xml (tax number parts),
//   odoo-old/odoo/tools/bank_account_number.py:95-96.

/** Hungarian domestic VAT: 8 digits, 1-5, 2 digits, optional `HU` prefix. */
export const HU_VAT_RE = /^(?:HU)?\d{8}-[1-5]-\d{2}$/;

/** Hungarian bank account: 16 or 24 dash-separated digits, or an IBAN. */
export const HU_BANK_ACCOUNT_RE =
  /^(?:\d{8}-\d{8}-\d{8}|\d{8}-\d{8}|[A-Z]{2}\d{2}[0-9A-Za-z]{11,30})$/;

/** res_partner.py:2035 `_check_tin_hu_companies_re`: 8 digits, 1-5, 2 digits. */
export const HU_COMPANY_TIN_RE = /^\d{8}-?[1-5]-?\d{2}$/;

export interface TaxNumberParts {
  readonly taxpayerId: string;
  readonly vatCode: string;
  readonly countyCode: string;
}

/**
 * The NAV tax-number split of template_invoice.xml
 * (`nav_online_invoice_xml_3_0_tax_number`): a dashed VAT drops the dash at
 * index 8 and 10; a plain one takes the 9th and 10th characters. Short values
 * yield empty parts, which the template renders as empty elements.
 */
export function vatNumberParts(vat: string | null | undefined): TaxNumberParts | null {
  if (!vat) return null;
  if (vat.includes('-')) {
    return {
      taxpayerId: vat.slice(0, 8),
      vatCode: vat.slice(9, 10),
      countyCode: vat.slice(11, 13),
    };
  }
  return { taxpayerId: vat.slice(0, 8), vatCode: vat.slice(8, 9), countyCode: vat.slice(9, 11) };
}

/**
 * `parse_vat` (account_move.py:1170-1180): join the non-empty taxpayer id,
 * VAT code and county code with dashes.
 */
export function parseTaxNumber(parts: Partial<TaxNumberParts>): string {
  return [parts.taxpayerId, parts.vatCode, parts.countyCode].filter(Boolean).join('-');
}

export interface VatPartner {
  readonly countryCode?: string | null;
  readonly vat?: string | null;
  readonly groupVat?: string | null;
}

export interface PartnerVatData {
  readonly tax_number?: string;
  readonly group_member_tax_number?: string;
  readonly community_vat_number?: string;
  readonly third_state_tax_id?: string;
}

// Python `a or b`: the first truthy operand, else the last one.
function orChain(...values: Array<string | null | undefined>): string | undefined {
  let last: string | undefined;
  for (const value of values) {
    if (value) return value;
    last = value ?? undefined;
  }
  return last;
}

/**
 * get_vat_data (account_move.py:825-834): a Hungarian (or forced-VAT) partner
 * reports its group VAT as tax number and the member VAT as group member
 * number; an EU partner reports a community VAT number; anyone else a third
 * state tax id. Falsy values are omitted from the result, as the template
 * `t-if` would drop them.
 */
export function partnerVatData(
  partner: VatPartner,
  options: { readonly forceVat?: string | null; readonly euCountryCodes?: readonly string[] } = {},
): PartnerVatData {
  const forceVat = options.forceVat ?? undefined;
  if (partner.countryCode === 'HU' || forceVat) {
    const groupVat = partner.groupVat ?? undefined;
    const vat = partner.vat ?? undefined;
    const taxNumber = orChain(groupVat, forceVat, vat);
    const groupMemberTaxNumber = groupVat ? orChain(forceVat, vat) : undefined;
    return {
      ...(taxNumber ? { tax_number: taxNumber } : {}),
      ...(groupMemberTaxNumber ? { group_member_tax_number: groupMemberTaxNumber } : {}),
    };
  }
  if (partner.countryCode && (options.euCountryCodes ?? []).includes(partner.countryCode)) {
    return partner.vat ? { community_vat_number: partner.vat } : {};
  }
  return partner.vat ? { third_state_tax_id: partner.vat } : {};
}

export interface HuCompanyPartner {
  readonly countryCode?: string | null;
  readonly vat?: string | null;
  readonly isCommercialPartner?: boolean;
}

/**
 * The Hungarian branch of `_compute_is_company` (res_partner.py:16-38).
 * Returns `undefined` for a non-Hungarian partner: Odoo then falls back to
 * `super()`, which is base-partner behavior outside this package.
 *
 * A partner with a HU VAT is a company when the VAT is `HU` + 8 digits or
 * matches the domestic 8-1/5-2 TIN format.
 */
export function huCompanyFromVat(partner: HuCompanyPartner): boolean | undefined {
  if (partner.countryCode !== 'HU') return undefined;
  // has_vat (base res_partner.py:942-945): a non-empty VAT that is not a placeholder.
  const rawVat = partner.vat;
  const hasVat = Boolean(rawVat && !['/', 'na', 'NA'].includes(rawVat));
  if (!partner.isCommercialPartner || !rawVat || !hasVat) return false;
  const vat = rawVat.replaceAll(' ', '').toUpperCase();
  return (vat.startsWith('HU') && vat.length === 10) || HU_COMPANY_TIN_RE.test(vat);
}

/**
 * `_run_vies_test` (res_partner.py:46-50): VIES only understands the EU form,
 * so a Hungarian domestic VAT `12345678-1-12` becomes `HU12345678` before the
 * base check.
 */
export function huViesVatNumber(vatNumber: string, defaultCountryCode?: string | null): string {
  if (defaultCountryCode === 'HU' && !vatNumber.startsWith('HU')) {
    return `HU${vatNumber.slice(0, 8)}`;
  }
  return vatNumber;
}

/**
 * normalize_account_number (odoo/tools/bank_account_number.py:95-96): strip
 * every non-word character and upper-case. JavaScript's \W is ASCII-only, so
 * non-ASCII letters are a documented gap.
 */
export function normalizeAccountNumber(accountNumber: string | null | undefined): string {
  return (accountNumber ?? '').replace(/[\W_]/g, '').toUpperCase();
}

/**
 * format_bank_account_number (account_move.py:836-841): IBAN accounts are
 * normalized (NAV wants no spaces); other account numbers are kept verbatim.
 */
export function formatBankAccountNumber(
  bankAccount:
    | { readonly accountType?: string | null; readonly accountNumber?: string | null }
    | null
    | undefined,
): string | undefined {
  if (!bankAccount) return undefined;
  if (bankAccount.accountType === 'iban') return normalizeAccountNumber(bankAccount.accountNumber);
  return bankAccount.accountNumber ?? undefined;
}
