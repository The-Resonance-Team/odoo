/**
 * GTU codes of the l10n_pl product.template extension (models/product.py:7-25).
 *
 * The Odoo field is a plain Selection used on the JPK_VAT declaration; the
 * codes have no behavior of their own, so this module only carries the
 * selection as data.
 */

export interface PlGtuCodeDefinition {
  readonly value: string;
  readonly label: string;
}

export const PL_GTU_CODES: readonly PlGtuCodeDefinition[] = [
  { value: 'GTU_01', label: 'GTU_01 - Alcoholic beverages' },
  { value: 'GTU_02', label: 'GTU_02 - Goods referred to under Art. 103 sec 5aa' },
  { value: 'GTU_03', label: 'GTU_03 - Fuel oil for excise duty, lubricating oils and other oils' },
  { value: 'GTU_04', label: 'GTU_04 - Tobacco products, tobacco, e-liquid' },
  { value: 'GTU_05', label: 'GTU_05 - Wastes' },
  { value: 'GTU_06', label: 'GTU_06 - Electronic devices, their parts and materials' },
  { value: 'GTU_07', label: 'GTU_07 - Vehicles and vehicle parts' },
  { value: 'GTU_08', label: 'GTU_08 - Precious metals and base metals' },
  { value: 'GTU_09', label: 'GTU_09 - Medicament and medical devices, medicinal products' },
  { value: 'GTU_10', label: 'GTU_10 - Buildings, structures and land' },
  {
    value: 'GTU_11',
    label: 'GTU_11 - Services related to the greenhouse gas emission allowance trading',
  },
  { value: 'GTU_12', label: 'GTU_12 - Intangible services' },
  { value: 'GTU_13', label: 'GTU_13 - Transport services and warehouse management services' },
];

export type PlGtuCode = (typeof PL_GTU_CODES)[number]['value'];
