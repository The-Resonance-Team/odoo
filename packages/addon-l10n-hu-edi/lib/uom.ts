// NAV unit-of-measure vocabulary of Odoo 20 l10n_hu_edi.
// Source: odoo-old/addons/l10n_hu_edi/models/uom_uom.py:9-24.

/** `uom.uom.l10n_hu_edi_code` selection. */
export const HU_NAV_UOM_CODES = [
  'PIECE',
  'KILOGRAM',
  'TON',
  'KWH',
  'DAY',
  'HOUR',
  'MINUTE',
  'MONTH',
  'LITER',
  'KILOMETER',
  'CUBIC_METER',
  'METER',
  'LINEAR_METER',
  'CARTON',
  'PACK',
] as const;

export type HuNavUomCode = (typeof HU_NAV_UOM_CODES)[number];
