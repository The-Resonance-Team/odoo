import type { ModelWrites } from './web.writes';

/** res.lang (res_lang.py) writes: basic editable language fields. */
export const languageWrites: ModelWrites = {
  prismaModel: 'language',
  columns: {
    name: 'name',
    code: 'code',
    iso_code: 'isoCode',
    url_code: 'urlCode',
    active: 'active',
    direction: 'direction',
    date_format: 'dateFormat',
    time_format: 'timeFormat',
    week_start: 'weekStart',
    grouping: 'grouping',
    decimal_point: 'decimalPoint',
    thousands_sep: 'thousandsSeparator',
  },
  many2one: {},
  defaults: { active: true },
};
