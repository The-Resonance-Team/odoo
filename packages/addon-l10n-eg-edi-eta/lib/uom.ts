// Port of the two product/UoM helpers the ETA export lines read.
//
// Source: odoo-old/addons/uom/models/uom_uom.py:142-172 and
// odoo-old/addons/product/models/product_template.py:575-585.

export interface EtaUom {
  readonly id: number;
  /** `uom.uom.factor`. */
  readonly factor: number;
}

/**
 * `_compute_quantity(qty, to_unit, round=False)` (uom_uom.py:142-172): the
 * unrounded conversion by factor; a falsy unit or a zero quantity returns the
 * quantity unchanged, the same unit skips the factors.
 */
export function convertUomQuantity(qty: number, from: EtaUom | null, to: EtaUom | null): number {
  if (!from || !qty) return qty;
  if (from.id === to?.id) return qty;
  const amount = qty * from.factor;
  return to ? amount / to.factor : amount;
}

export type WeightUom = 'kg' | 'lb';

/**
 * `_get_weight_uom_id_from_ir_config_parameter` (product_template.py:575-585):
 * the weight is in pounds only when `product.weight_in_lbs` is '1'.
 */
export function weightUomFromConfigParam(value: string | null | undefined): WeightUom {
  return value === '1' ? 'lb' : 'kg';
}

/**
 * The `weightUnitType` mapping of `_l10n_eg_eta_prepare_invoice_lines_data`
 * (account_move.py:645-649): KGM for kilograms, LB for pounds.
 */
export function etaWeightUnitType(weightUom: WeightUom): 'KGM' | 'LB' {
  return weightUom === 'lb' ? 'LB' : 'KGM';
}
