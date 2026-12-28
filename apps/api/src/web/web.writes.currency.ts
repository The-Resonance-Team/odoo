import type { ModelWrites } from './web.writes';

/** res.currency (res_currency.py) writes: basic editable fields only. */
export const currencyWrites: ModelWrites = {
  prismaModel: 'currency',
  columns: {
    name: 'code',
    full_name: 'fullName',
    symbol: 'symbol',
    active: 'active',
    position: 'position',
    rounding: 'rounding',
    decimal_places: 'decimalPlaces',
    iso_numeric: 'isoNumeric',
  },
  many2one: {},
  defaults: { active: true, position: 'after' },
};
