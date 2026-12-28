import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';

import { decimalPlacesOf, formatDate } from './web.records';

import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';
import { currencyWrites } from './web.writes.currency';
import { languageWrites } from './web.writes.language';

/** Every currency with its latest rate, as res.currency reads compute them. */
export async function currencyRecords(
  prisma: PrismaService,
  ids?: readonly bigint[],
): Promise<Map<bigint, OrmRecord>> {
  const rows = await prisma.client.currency.findMany({
    where: ids === undefined ? {} : { id: { in: [...ids] } },
  });
  const scope = ids === undefined ? rows.map((row) => row.id) : [...ids];
  if (scope.length === 0) return new Map();
  const rates = await prisma.client.currencyRate.findMany({
    where: { currencyId: { in: scope } },
    select: { currencyId: true, rate: true, effectiveDate: true },
    orderBy: [{ currencyId: 'asc' }, { effectiveDate: 'desc' }],
  });
  const latestRate = new Map<bigint, { rate: number; date: string }>();
  for (const rate of rates) {
    if (latestRate.has(rate.currencyId)) continue;
    latestRate.set(rate.currencyId, {
      rate: rate.rate === null ? 1 : Number(rate.rate),
      date: formatDate(rate.effectiveDate),
    });
  }
  return new Map(
    rows.map((row) => {
      const latest = latestRate.get(row.id);
      const rate = latest?.rate ?? 1;
      const digits = row.decimalPlaces ?? decimalPlacesOf(row.rounding);
      const record: OrmRecord = {
        id: Number(row.id),
        name: row.code,
        display_name: row.fullName ?? row.code,
        code: row.code,
        symbol: row.symbol,
        full_name: row.fullName ?? row.code,
        active: row.active ?? true,
        position: row.position ?? 'after',
        rounding: row.rounding === null ? 0.01 : Number(row.rounding),
        decimal_places: digits,
        iso_numeric: row.isoNumeric ?? false,
        currency_unit_label: resolveTranslatedText(row.unitLabel) ?? false,
        currency_subunit_label: resolveTranslatedText(row.subunitLabel) ?? false,
        rate,
        inverse_rate: rate === 0 ? 1 : 1 / rate,
        rate_date: latest?.date ?? false,
      };
      return [row.id, record] as const;
    }),
  );
}

/** res.currency (res_currency.py), served from the Currency table. */
export const currencyModel: ModelDescriptor = {
  model: 'res.currency',
  order: 'active desc, name',
  writes: currencyWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Currency', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    iso_numeric: { type: 'integer', string: 'Currency numeric code.' },
    full_name: { type: 'char', string: 'Name' },
    symbol: { type: 'char', string: 'Symbol', required: true },
    rate: { type: 'float', string: 'Current Rate' },
    inverse_rate: { type: 'float', string: 'Inverse Rate', readonly: true },
    rate_date: { type: 'date', string: 'Last Rate Update', readonly: true },
    rounding: { type: 'float', string: 'Rounding Factor' },
    decimal_places: { type: 'integer', string: 'Decimal Places' },
    active: { type: 'boolean', string: 'Active' },
    position: {
      type: 'selection',
      string: 'Symbol Placement',
      selection: [
        ['after', 'After Amount'],
        ['before', 'Before Amount'],
      ],
    },
    currency_unit_label: { type: 'char', string: 'Currency Unit' },
    currency_subunit_label: { type: 'char', string: 'Currency Subunit' },
  },
  load: currencyRecords,
};

/** res.lang (res_lang.py), served from the Language table. */
export const languageModel: ModelDescriptor = {
  model: 'res.lang',
  order: 'name',
  writes: languageWrites,
  fields: {
    id: { type: 'integer', string: 'ID' },
    name: { type: 'char', string: 'Name', required: true },
    display_name: { type: 'char', string: 'Display Name' },
    code: { type: 'char', string: 'Locale Code', required: true },
    iso_code: { type: 'char', string: 'ISO code' },
    url_code: { type: 'char', string: 'URL Code', required: true },
    active: { type: 'boolean', string: 'Active' },
    direction: {
      type: 'selection',
      string: 'Direction',
      selection: [
        ['ltr', 'Left-to-Right'],
        ['rtl', 'Right-to-Left'],
      ],
    },
    date_format: { type: 'selection', string: 'Date Format' },
    time_format: { type: 'selection', string: 'Time Format' },
    week_start: { type: 'selection', string: 'First Day of Week' },
    grouping: { type: 'selection', string: 'Separator Format' },
    decimal_point: { type: 'char', string: 'Decimal Separator' },
    thousands_sep: { type: 'char', string: 'Thousands Separator' },
  },
  async load(prisma: PrismaService, ids?: readonly bigint[]): Promise<Map<bigint, OrmRecord>> {
    const rows = await prisma.client.language.findMany({
      where: ids === undefined ? {} : { id: { in: [...ids] } },
      orderBy: { name: 'asc' },
    });
    return new Map(
      rows.map((row) => {
        const record: OrmRecord = {
          id: Number(row.id),
          name: row.name,
          display_name: row.name,
          code: row.code,
          iso_code: row.isoCode ?? false,
          url_code: row.urlCode,
          active: row.active ?? true,
          direction: row.direction,
          date_format: row.dateFormat,
          time_format: row.timeFormat,
          week_start: row.weekStart,
          grouping: row.grouping,
          decimal_point: row.decimalPoint,
          thousands_sep: row.thousandsSeparator ?? false,
        };
        return [row.id, record] as const;
      }),
    );
  },
};
