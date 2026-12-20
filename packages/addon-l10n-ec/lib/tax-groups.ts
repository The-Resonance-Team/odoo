// Pure port of l10n_ec's account.tax.group extension
// (addons/l10n_ec/models/account_tax_group.py:8-26).

export interface EcTaxGroupType {
  /** l10n_ec_type selection value. */
  readonly value: string;
  readonly label: string;
}

/** _TYPE_EC: Ecuadorian tax subtypes, in Odoo's declaration order. */
export const EC_TAX_GROUP_TYPES: readonly EcTaxGroupType[] = [
  { value: 'vat05', label: 'VAT 5%' },
  { value: 'vat08', label: 'VAT 8%' },
  { value: 'vat12', label: 'VAT 12%' },
  { value: 'vat13', label: 'VAT 13%' },
  { value: 'vat14', label: 'VAT 14%' },
  { value: 'vat15', label: 'VAT 15%' },
  { value: 'zero_vat', label: 'VAT 0%' },
  { value: 'not_charged_vat', label: 'VAT Not Charged' },
  { value: 'exempt_vat', label: 'VAT Exempt' },
  { value: 'ice', label: 'Special Consumptions Tax (ICE)' },
  { value: 'irbpnr', label: 'Plastic Bottles (IRBPNR)' },
  { value: 'withhold_vat_sale', label: 'VAT Withhold on Sales' },
  { value: 'withhold_vat_purchase', label: 'VAT Withhold on Purchases' },
  { value: 'withhold_income_sale', label: 'Profit Withhold on Sales' },
  { value: 'withhold_income_purchase', label: 'Profit Withhold on Purchases' },
  { value: 'outflows_tax', label: 'Exchange Outflows' },
  { value: 'other', label: 'Others' },
];

/** The label of a selection value from _TYPE_EC (account_tax_group.py:8-26), or null. */
export function ecTaxGroupTypeLabel(value: string | null | undefined): string | null {
  return EC_TAX_GROUP_TYPES.find((type) => type.value === value)?.label ?? null;
}
