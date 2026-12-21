// Pure port of the Sri Lanka tax-invoice qualification decisions.
// Source: odoo-old/addons/l10n_lk/models/account_move.py:67-129 and
// odoo-old/addons/l10n_lk/models/res_partner.py:9-28. Recordsets, field
// storage and the PDF/CSS stay with the caller; every input here is a plain
// value.

export const LK_COUNTRY_CODE = 'LK';

/** Chart-template tax group xmlids the qualification reads (account_move.py:104-108). */
export const LK_TAX_GROUP_XMLIDS = Object.freeze({
  taxable18: 'l10n_lk_tax_group_18',
  zeroRated: 'l10n_lk_tax_group_zero_rated',
  wht: 'l10n_lk_tax_group_wht',
  ait: 'l10n_lk_tax_group_ait',
});

export interface LkTaxGroupSet {
  readonly taxable18: string;
  readonly zeroRated: string;
  readonly wht: string;
  readonly ait: string;
}

/** One invoice line reduced to what the taxability decision reads. */
export interface LkTaxLine {
  /** line.display_type == 'product' (sections and notes are excluded). */
  readonly isProduct: boolean;
  /** The tax_group_id xmlids of the line's taxes. */
  readonly taxGroupXmlids: readonly string[];
}

/**
 * _l10n_lk_has_taxable_taxes (account_move.py:91-116): every product line must
 * carry 18% or zero-rated taxes only. WHT/AIT withholding taxes are ignored
 * for the decision; a line with no VAT tax, or any other group, disqualifies
 * the invoice. No product line at all is not a tax invoice.
 */
export function hasLkTaxableTaxes(
  lines: readonly LkTaxLine[],
  groups: LkTaxGroupSet = LK_TAX_GROUP_XMLIDS,
): boolean {
  const productLines = lines.filter((line) => line.isProduct);
  if (productLines.length === 0) {
    return false;
  }
  const taxableGroups = new Set([groups.taxable18, groups.zeroRated]);
  const withholdingGroups = new Set([groups.wht, groups.ait]);
  for (const line of productLines) {
    const vatTaxes = line.taxGroupXmlids.filter((group) => !withholdingGroups.has(group));
    const allTaxable = vatTaxes.every((group) => taxableGroups.has(group));
    if (vatTaxes.length === 0 || !allTaxable) {
      return false;
    }
  }
  return true;
}

export interface LkTaxInvoiceInput {
  /** move.country_code, related to company_id.account_fiscal_country_id.code. */
  readonly fiscalCountryCode: string | null;
  readonly companyVatRegistered: boolean;
  /** commercial_partner_id.l10n_lk_vat_registered. */
  readonly commercialPartnerVatRegistered: boolean;
  /** debit_origin_id is set (debit notes are not tax invoices). */
  readonly hasDebitOrigin: boolean;
  readonly hasTaxableTaxes: boolean;
}

/**
 * _l10n_lk_is_tax_invoice_company (account_move.py:67-83): both parties
 * VAT-registered, LK fiscal country, not a debit note, and taxable lines only.
 */
export function isLkTaxInvoice(input: LkTaxInvoiceInput): boolean {
  return (
    input.fiscalCountryCode === LK_COUNTRY_CODE &&
    input.companyVatRegistered &&
    input.commercialPartnerVatRegistered &&
    !input.hasDebitOrigin &&
    input.hasTaxableTaxes
  );
}

export interface LkSequenceUseInput {
  readonly fiscalCountryCode: string | null;
  readonly companyVatRegistered: boolean;
  /** move.is_sale_document(include_receipts=False). */
  readonly isSaleDocument: boolean;
  readonly moveType: string;
}

/**
 * _l10n_lk_use_tax_invoice_sequence (account_move.py:118-129): all LK sale
 * documents except refunds from VAT-registered companies. Unlike the tax
 * invoice decision it checks neither partner VAT nor line taxability.
 */
export function useLkTaxInvoiceSequence(input: LkSequenceUseInput): boolean {
  return (
    input.fiscalCountryCode === LK_COUNTRY_CODE &&
    input.companyVatRegistered &&
    input.isSaleDocument &&
    input.moveType !== 'out_refund'
  );
}

/**
 * _compute_l10n_lk_vat_registered (res_partner.py:19-28): VAT-registered when
 * the VAT number has at least 13 digits and its last four are 7000. The
 * country is deliberately not checked. Digit selection is JavaScript's
 * \p{Nd}; Python's str.isdigit() also accepts non-decimal numeric characters
 * (for example a superscript two), which are not modelled here.
 */
export function computeLkVatRegistered(vat: string | null | undefined): boolean {
  const digits = [...(vat ?? '')].filter((char) => /\p{Nd}/u.test(char)).join('');
  return digits.length >= 13 && digits.slice(-4) === '7000';
}
