/**
 * myDATA unit-of-measure mapping from Odoo 20
 * `l10n_gr_edi_delivery_note/models/stock_move.py:4-31`.
 */
import { isGreekCompany } from './company';

/**
 * Odoo `MEASUREMENT_UNIT_SELECTION` (stock_move.py:4-11): myDATA code and the
 * English UoM name it matches.
 */
export const MEASUREMENT_UNIT_SELECTION: readonly (readonly [string, string])[] = [
  ['1', 'Units'],
  ['2', 'kg'],
  ['3', 'L'],
  ['4', 'm'],
  ['5', 'm²'],
  ['6', 'm³'],
];

/** Odoo's `{name: code for code, name in MEASUREMENT_UNIT_SELECTION}` (stock_move.py:26). */
const UOM_NAME_TO_CODE: Readonly<Record<string, string>> = Object.fromEntries(
  MEASUREMENT_UNIT_SELECTION.map(([code, name]) => [name, code]),
);

/**
 * myDATA unit code of a stock move.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_move.py:24-31`
 * (`_compute_l10n_gr_edi_measurement_unit`): when the picking belongs to a
 * Greek company and the move has a UoM, the UoM name in English
 * (`with_context(lang='en_US').name`, supplied here as `uomName`) is looked up
 * in `MEASUREMENT_UNIT_SELECTION`; an unknown name gives None. Any other case
 * gives False. Both unset outcomes are `null` here.
 */
export function measurementUnit(input: {
  uomName: string | null | undefined;
  countryCode: string | null | undefined;
}): string | null {
  if (!isGreekCompany(input.countryCode) || input.uomName === null || input.uomName === undefined) {
    return null;
  }
  return UOM_NAME_TO_CODE[input.uomName] ?? null;
}
