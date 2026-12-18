import { PrismaService } from '@odoo/pkg-db';

import { resolveTranslatedText } from '../common/translated-text';
import { matchesDomain, toFieldList, toIdList } from './web.mappers';
import { decimalPlacesOf, formatDate, orderRecords, paginate, project } from './web.records';

import type { OrmRecord } from './web.types';

export async function readCurrencies(
  prisma: PrismaService,
  idsValue: unknown,
  fieldsValue: unknown,
): Promise<OrmRecord[]> {
  const ids = toIdList(idsValue);
  const records = await currencyRecords(prisma, ids);
  const fields = toFieldList(fieldsValue);
  return ids.flatMap((id) => {
    const record = records.get(id);
    return record === undefined ? [] : [project(record, fields, 'res.currency')];
  });
}

export async function searchReadCurrencies(
  prisma: PrismaService,

  domain: unknown,
  fieldsValue: unknown,
  kwargs: Readonly<Record<string, unknown>>,
): Promise<OrmRecord[]> {
  const records = [...(await currencyRecords(prisma, undefined)).values()].filter((record) =>
    matchesDomain(record, domain),
  );
  const fields = toFieldList(fieldsValue);
  // res.currency._order = 'active desc, name' (res_currency.py:56).
  const order = kwargs.order ?? 'active desc, name';
  return paginate(orderRecords(records, order), kwargs.limit, kwargs.offset).map((record) =>
    project(record, fields, 'res.currency'),
  );
}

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
        code: row.code,
        symbol: row.symbol,
        full_name: row.fullName,
        active: row.active ?? true,
        position: row.position,
        rounding: row.rounding === null ? 0.01 : Number(row.rounding),
        decimal_places: digits,
        digits: [69, digits],
        iso_numeric: row.isoNumeric,
        currency_unit_label: resolveTranslatedText(row.unitLabel),
        currency_subunit_label: resolveTranslatedText(row.subunitLabel),
        rate,
        inverse_rate: rate === 0 ? 1 : 1 / rate,
        rate_date: latest?.date ?? null,
      };
      return [row.id, record];
    }),
  );
}

export async function readCompanies(
  prisma: PrismaService,
  idsValue: unknown,
  fieldsValue: unknown,
): Promise<OrmRecord[]> {
  const ids = toIdList(idsValue);
  const records = await companyRecords(prisma, ids);
  const fields = toFieldList(fieldsValue);
  return ids.flatMap((id) => {
    const record = records.get(id);
    return record === undefined ? [] : [project(record, fields, 'res.company')];
  });
}

export async function searchReadCompanies(
  prisma: PrismaService,

  domain: unknown,
  fieldsValue: unknown,
  kwargs: Readonly<Record<string, unknown>>,
): Promise<OrmRecord[]> {
  const records = [...(await companyRecords(prisma)).values()].filter((record) =>
    matchesDomain(record, domain),
  );
  const fields = toFieldList(fieldsValue);
  // res.company._order = 'sequence, name' (res_company.py:64).
  const order = kwargs.order ?? 'sequence, name';
  return paginate(orderRecords(records, order), kwargs.limit, kwargs.offset).map((record) =>
    project(record, fields, 'res.company'),
  );
}

export async function companyRecords(
  prisma: PrismaService,
  ids?: readonly bigint[],
): Promise<Map<bigint, OrmRecord>> {
  const rows = await prisma.client.company.findMany({
    where: ids === undefined ? {} : { id: { in: [...ids] } },
    include: {
      currency: { select: { id: true, code: true } },
      partner: {
        select: {
          id: true,
          name: true,
          country: { select: { id: true, name: true } },
        },
      },
      parent: { select: { id: true, name: true } },
      children: { select: { id: true }, orderBy: { id: 'asc' } },
    },
  });
  return new Map(
    rows.map((row) => {
      const record: OrmRecord = {
        id: Number(row.id),
        name: row.name,
        display_name: row.name,
        active: row.active ?? true,
        sequence: row.sequence,
        currency_id: row.currency ? [Number(row.currency.id), row.currency.code] : false,
        partner_id: row.partner ? [Number(row.partner.id), row.partner.name ?? ''] : false,
        parent_id: row.parent ? [Number(row.parent.id), row.parent.name] : false,
        child_ids: row.children.map((child) => Number(child.id)),
        country_id:
          row.partner?.country === null || row.partner?.country === undefined
            ? false
            : [
                Number(row.partner.country.id),
                resolveTranslatedText(row.partner.country.name) ?? '',
              ],
        email: row.email,
        phone: row.phone,
      };
      return [row.id, record];
    }),
  );
}
