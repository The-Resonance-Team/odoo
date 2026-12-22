// NAV tax-type vocabulary of Odoo 20 l10n_hu_edi.
// Source: odoo-old/addons/l10n_hu_edi/models/account_tax.py:9-44,63-66.

/** `account.tax.l10n_hu_tax_type` selection (account_tax.py:9-30). */
export const HU_NAV_TAX_TYPES = [
  { value: 'VAT', label: 'Normal VAT (percent based)' },
  { value: 'AAM', label: 'AAM - Personal tax exemption' },
  {
    value: 'TAM',
    label:
      'TAM - tax-exempt activity or tax-exempt due to being in public interest or special in nature',
  },
  {
    value: 'KBAET',
    label: 'KBAET - intra-Community exempt supply, without new means of transport',
  },
  { value: 'KBAUK', label: 'KBAUK - tax-exempt, intra-Community sales of new means of transport' },
  {
    value: 'EAM',
    label: 'EAM - tax-exempt, extra-Community sales of goods (export of goods to a non-EU country)',
  },
  {
    value: 'NAM',
    label: 'NAM - tax-exempt on other grounds related to international transactions',
  },
  { value: 'ATK', label: 'ATK - Outside the scope of VAT' },
  {
    value: 'EUFAD37',
    label:
      'EUFAD37 - Based on section 37 of the VAT Act, a reverse charge transaction carried out in another Member State',
  },
  {
    value: 'EUFADE',
    label:
      'EUFADE - Reverse charge transaction carried out in another Member State, not subject to Section 37 of the VAT Act',
  },
  { value: 'EUE', label: 'EUE - Non-reverse charge transaction performed in another Member State' },
  { value: 'HO', label: 'HO - Transaction in a third country' },
  { value: 'DOMESTIC_REVERSE', label: 'DOMESTIC_REVERSE - Domestic reverse-charge regime' },
  {
    value: 'TRAVEL_AGENCY',
    label: 'TRAVEL_AGENCY - Profit-margin based regime for travel agencies',
  },
  { value: 'SECOND_HAND', label: 'SECOND_HAND - Profit-margin based regime for second-hand sales' },
  { value: 'ARTWORK', label: 'ARTWORK - Profit-margin based regime for artwork sales' },
  { value: 'ANTIQUES', label: 'ANTIQUES - Profit-margin based regime for antique sales' },
  {
    value: 'REFUNDABLE_VAT',
    label:
      'REFUNDABLE_VAT - VAT incurred under sections 11 or 14, without an agreement from the beneficiary to reimburse VAT',
  },
  {
    value: 'NONREFUNDABLE_VAT',
    label:
      'NONREFUNDABLE_VAT - VAT incurred under sections 11 or 14, with an agreement from the beneficiary to reimburse VAT',
  },
  { value: 'NO_VAT', label: 'VAT not applicable pursuant to section 17 of the VAT Act' },
] as const;

export type HuNavTaxType = (typeof HU_NAV_TAX_TYPES)[number]['value'];

/** `_DEFAULT_TAX_REASONS` (account_tax.py:32-44), English source strings. */
export const DEFAULT_HU_TAX_REASONS: Readonly<Record<string, string>> = {
  AAM: 'AAM Tax exempt',
  TAM: 'TAM Exempt property',
  KBAET: 'KBAET sale to EU - VAT tv.§ 89.',
  KBAUK: 'KBAUK New means of transport within the EU - VAT tv.§ 89.§(2)',
  EAM: 'EAM Product export to 3rd country - VAT tv.98-109.§',
  NAM: 'NAM other export transaction VAT law § 110-118',
  ATK: 'ATK Outside the scope of VAT - VAT tv.2-3.§',
  EUFAD37: 'EUFAD37 § 37 (1) Reverse VAT in another EU country',
  EUFADE: 'EUFADE Reverse charge of VAT in another EU country not VAT tv. § 37 (1)',
  EUE: 'EUE Sales made in a 2nd EU country',
  HO: 'HO Service to 3rd country',
};

/**
 * `_compute_l10n_hu_tax_reason` (account_tax.py:63-66): the default reason for
 * the tax type, or the empty string. Translation is not ported.
 */
export function huTaxReason(taxType: string | null | undefined): string {
  return (taxType && DEFAULT_HU_TAX_REASONS[taxType]) || '';
}

/** Tax types rendered as `vatExemption` (template_invoice.xml). */
export const HU_VAT_EXEMPTION_TYPES: readonly string[] = [
  'AAM',
  'TAM',
  'KBAET',
  'KBAUK',
  'EAM',
  'NAM',
];

/** Tax types rendered as `vatOutOfScope` (template_invoice.xml). */
export const HU_VAT_OUT_OF_SCOPE_TYPES: readonly string[] = [
  'ATK',
  'EUFAD37',
  'EUFADE',
  'EUE',
  'HO',
];

/** Tax types rendered as `marginSchemeIndicator` (template_invoice.xml). */
export const HU_MARGIN_SCHEME_TYPES: readonly string[] = [
  'TRAVEL_AGENCY',
  'SECOND_HAND',
  'ARTWORK',
  'ANTIQUES',
];
