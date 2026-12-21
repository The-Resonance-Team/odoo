import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { matchesDomain } from './web.mappers';
import { groupRecords, parseAggregates, parseGroupby } from './web.groupby';
import { aggregateValue, formatGroup, numberOrUndefined, sortGroups } from './web.read.group';
import { domainOf, matchingRecords } from './web.orm.reads';

import type { AggregateSpec, GroupbySpec } from './web.groupby';
import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** A list argument of a read_group call: undefined/false means "empty". */
function listOf(value: unknown, label: string): unknown[] {
  if (value === undefined || value === null || value === false) return [];
  if (!Array.isArray(value)) throw new BadRequestException(`${label} must be a list`);
  return value;
}

/** The aggregate values of a group as a pseudo-record, for a having domain. */
function aggregateDict(
  row: { records: readonly OrmRecord[] },
  aggregates: readonly AggregateSpec[],
): OrmRecord {
  return Object.fromEntries(
    aggregates.map((aggregate) => [aggregate.spec, aggregateValue(aggregate, row.records)]),
  );
}

/** The groups of one grouping, ordered, having-filtered, paged and formatted. */
export async function readGroupRows(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  domain: unknown,
  groupby: GroupbySpec[],
  aggregates: AggregateSpec[],
  having: unknown[],
  offset: number,
  limit: number | undefined,
  order: string | undefined,
  context?: unknown,
): Promise<Record<string, unknown>[]> {
  const records = await matchingRecords(prisma, descriptor, domain, context);
  const rows = groupRecords(records, groupby, descriptor.fields);
  const sorted = sortGroups(rows, groupby, aggregates, order);
  const filtered =
    having.length === 0
      ? sorted
      : sorted.filter((row) => matchesDomain(aggregateDict(row, aggregates), having));
  const page = filtered.slice(
    offset,
    limit !== undefined && limit > 0 ? offset + limit : undefined,
  );
  return page.map((row) => formatGroup(descriptor, groupby, aggregates, row).dict);
}

/**
 * formatted_read_group(domain, groupby, aggregates, having, offset, limit, order):
 * the formatted groups of a read_group, without length or unfolding.
 * Odoo 20: addons/web/models/models.py:1069.
 */
export async function formattedReadGroup(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<Record<string, unknown>[]> {
  const domain = domainOf(args, kwargs);
  const groupby = parseGroupby(args[1] ?? kwargs.groupby ?? [], descriptor.fields);
  const aggregates = parseAggregates(args[2] ?? kwargs.aggregates, descriptor.fields);
  const having = listOf(args[3] ?? kwargs.having, 'having');
  const offset = numberOrUndefined(args[4] ?? kwargs.offset) ?? 0;
  const limit = numberOrUndefined(args[5] ?? kwargs.limit);
  const orderValue = args[6] ?? kwargs.order;
  const order = typeof orderValue === 'string' && orderValue.trim() !== '' ? orderValue : undefined;
  return readGroupRows(
    prisma,
    descriptor,
    domain,
    groupby,
    aggregates,
    having,
    offset,
    limit,
    order,
    kwargs.context,
  );
}

/**
 * formatted_read_grouping_sets(domain, grouping_sets, aggregates, order): one
 * formatted group list per grouping set (the pivot view's read).
 * Odoo 20: addons/web/models/models.py:969.
 */
export async function formattedReadGroupingSets(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<Record<string, unknown>[][]> {
  const domain = domainOf(args, kwargs);
  const sets = listOf(args[1] ?? kwargs.grouping_sets, 'grouping_sets').map((set) =>
    parseGroupby(set, descriptor.fields),
  );
  const aggregates = parseAggregates(args[2] ?? kwargs.aggregates, descriptor.fields);
  const orderValue = args[3] ?? kwargs.order;
  const order = typeof orderValue === 'string' && orderValue.trim() !== '' ? orderValue : undefined;
  return Promise.all(
    sets.map((groupby) =>
      readGroupRows(
        prisma,
        descriptor,
        domain,
        groupby,
        aggregates,
        [],
        0,
        undefined,
        order,
        kwargs.context,
      ),
    ),
  );
}
