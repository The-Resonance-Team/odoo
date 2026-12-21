import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';

import { matchesDomain } from './web.mappers';
import { groupRecords, parseAggregates, parseGroupby } from './web.groupby';
import {
  andDomains,
  formatGroup,
  groupLength,
  isRecord,
  numberOrUndefined,
  sortGroups,
} from './web.read.group';
import { domainOf, matchingRecords, webRead } from './web.orm.reads';
import { orderRecords, paginate } from './web.records';
import { modelDescriptor } from './web.models';

import type { AggregateSpec, GroupbySpec } from './web.groupby';
import type { ModelDescriptor } from './web.models';

/** One entry of the opening_info the client sends when reloading unfolded groups. */
interface OpeningInfo {
  readonly value?: unknown;
  readonly folded?: boolean;
  readonly offset?: number;
  readonly limit?: number;
  readonly progressbar_domain?: unknown;
  readonly groups?: OpeningInfo[];
}

/** The per-call options shared by every grouping level. */
interface LevelOptions {
  readonly aggregates: readonly AggregateSpec[];
  readonly groupby: readonly GroupbySpec[];
  readonly order?: string;
  readonly openingInfo?: OpeningInfo[];
  readonly autoUnfold: boolean;
  readonly unfoldSpec: unknown;
  readonly unfoldDefaultLimit: number;
  readonly maxOpened: number;
  /** The request context: active_test and max_number_opened_groups read it. */
  readonly context?: unknown;
}

/** The records order of an opened group (Odoo's order_searches). */
function recordsOrder(
  order: string | undefined,
  groupby: readonly GroupbySpec[],
  descriptor: ModelDescriptor,
): string {
  const grouped = new Set(groupby.map((spec) => spec.field));
  const terms = (order ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '');
  const specs: string[] = [];
  for (const term of terms) {
    const name = term.split(/\s+/)[0];
    if (grouped.has(name) || name === '__count') continue;
    specs.push(term);
  }
  for (const term of descriptor.order.split(',')) {
    const name = term.trim().split(/\s+/)[0];
    const ordered = terms.some((orderedTerm) => orderedTerm.split(/\s+/)[0] === name);
    if (!ordered && !grouped.has(name)) specs.push(term.trim());
  }
  return specs.length > 0 ? specs.join(', ') : descriptor.order;
}

/**
 * One grouping level of web_read_group: group, sort, page, format, then open
 * the groups the client asked for (or the first groups on auto_unfold).
 * Odoo 20: addons/web/models/models.py, web_read_group (614) and _open_groups (851).
 */
async function readLevel(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  parentDomain: unknown[],
  limit: number | undefined,
  offset: number,
  options: LevelOptions,
): Promise<{ groups: Record<string, unknown>[]; length: number }> {
  const spec = options.groupby[0];
  const records = await matchingRecords(prisma, descriptor, parentDomain, options.context);
  const rows = groupRecords(records, [spec], descriptor.fields);
  const sorted = sortGroups(rows, [...options.groupby], [...options.aggregates], options.order);
  const page = sorted.slice(offset, limit !== undefined && limit > 0 ? offset + limit : undefined);
  const length = groupLength(page.length, offset, limit, sorted.length);
  const groups = page.map((row) => formatGroup(descriptor, [spec], options.aggregates, row));

  const opening = new Map(
    (options.openingInfo ?? []).map((info) => [JSON.stringify(info.value ?? false), info]),
  );
  const lastLevel = options.groupby.length === 1;
  const recordsOpening: {
    dict: Record<string, unknown>;
    domain: unknown[];
    limit: number;
    offset: number;
  }[] = [];
  let opened = 0;
  const pending: Promise<void>[] = [];
  for (const group of groups) {
    const info = opening.get(JSON.stringify(group.serverValues[0]));
    let groupLimit = options.unfoldDefaultLimit;
    let groupOffset = 0;
    let progressbarDomain: unknown[] | undefined;
    let subgroupOpening: OpeningInfo[] | undefined;
    if (options.openingInfo !== undefined && info !== undefined) {
      if (info.folded) continue;
      groupLimit = numberOrUndefined(info.limit) ?? groupLimit;
      groupOffset = numberOrUndefined(info.offset) ?? 0;
      progressbarDomain = Array.isArray(info.progressbar_domain)
        ? info.progressbar_domain
        : undefined;
      subgroupOpening = Array.isArray(info.groups) ? info.groups : undefined;
    } else if (!options.autoUnfold || opened >= options.maxOpened) {
      // Odoo's auto fold/unfold: no __fold metadata is served, so every group
      // (of a relational field with a value) opens until the maximum.
      continue;
    }
    opened += 1;
    if (lastLevel) {
      const groupDomain = andDomains(group.domain, progressbarDomain);
      const count = Number(group.dict.__count ?? 0);
      if (groupOffset > 0 && groupOffset >= count) {
        group.dict.__offset = 0;
        groupOffset = 0;
      }
      recordsOpening.push({
        dict: group.dict,
        domain: groupDomain,
        limit: groupLimit,
        offset: groupOffset,
      });
    } else {
      const subgroupDomain = andDomains(parentDomain, group.domain);
      pending.push(
        readLevel(prisma, descriptor, subgroupDomain, groupLimit, groupOffset, {
          ...options,
          groupby: options.groupby.slice(1),
          openingInfo: subgroupOpening,
          autoUnfold: false,
        }).then((subgroups) => {
          group.dict.__groups = subgroups;
        }),
      );
    }
  }
  await Promise.all(pending);

  const order = recordsOrder(options.order, options.groupby, descriptor);
  await Promise.all(
    recordsOpening.map(async (entry) => {
      if (Number(entry.dict.__count ?? 0) === 0) {
        entry.dict.__records = [];
        return;
      }
      const matching = records.filter((record) => matchesDomain(record, entry.domain));
      const openedRecords = paginate(orderRecords(matching, order), entry.limit, entry.offset);
      entry.dict.__records = await webRead(
        prisma,
        descriptor,
        openedRecords.map((record) => Number(record.id)),
        options.unfoldSpec,
      );
    }),
  );
  return { groups: groups.map((group) => group.dict), length };
}

/** Odoo's _add_groupby_values: the extra read of a relational groupby field. */
async function addGroupbyValues(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  groupbyReadSpec: Record<string, unknown> | undefined,
  groupby: readonly GroupbySpec[],
  groups: readonly Record<string, unknown>[],
): Promise<void> {
  if (groupbyReadSpec === undefined || groups.length === 0) return;
  if (!groupby.some((spec) => spec.spec in groupbyReadSpec)) return;
  const spec = groupby[0];
  const readSpec = groupbyReadSpec[spec.spec];
  const relation = descriptor.fields[spec.field].relation;
  const related = relation === undefined ? undefined : modelDescriptor(relation);
  if (readSpec !== undefined && related !== undefined) {
    const ids = [
      ...new Set(
        groups
          .map((group) => {
            const value = group[spec.spec];
            return Array.isArray(value) ? Number(value[0]) : 0;
          })
          .filter((id) => id > 0),
      ),
    ];
    const values = await webRead(prisma, related, ids, readSpec);
    const byId = new Map(ids.map((id, index) => [id, values[index] ?? { id }]));
    for (const group of groups) {
      const value = group[spec.spec];
      group.__values = Array.isArray(value)
        ? (byId.get(Number(value[0])) ?? { id: false })
        : { id: false };
    }
  }
  const subgroups = groups.flatMap((group) => {
    const nested = group.__groups;
    return isRecord(nested) && Array.isArray(nested.groups)
      ? (nested.groups as Record<string, unknown>[])
      : [];
  });
  await addGroupbyValues(prisma, descriptor, groupbyReadSpec, groupby.slice(1), subgroups);
}

/**
 * web_read_group(domain, groupby, aggregates, limit, offset, order, ...):
 * grouped data for the list and kanban views.
 * Odoo 20: addons/web/models/models.py:614.
 */
export async function webReadGroup(
  prisma: PrismaService,
  descriptor: ModelDescriptor,
  args: readonly unknown[],
  kwargs: Readonly<Record<string, unknown>>,
): Promise<{ groups: Record<string, unknown>[]; length: number }> {
  const domain = domainOf(args, kwargs);
  const groupby = parseGroupby(args[1] ?? kwargs.groupby, descriptor.fields);
  if (groupby.length === 0) throw new BadRequestException('Need at least one item to groupby');
  const aggregates = parseAggregates(args[2] ?? kwargs.aggregates, descriptor.fields);
  const limit = numberOrUndefined(args[3] ?? kwargs.limit);
  const offset = numberOrUndefined(args[4] ?? kwargs.offset) ?? 0;
  const orderValue = args[5] ?? kwargs.order;
  const order = typeof orderValue === 'string' && orderValue.trim() !== '' ? orderValue : undefined;
  const context = isRecord(kwargs.context) ? kwargs.context : {};
  const result = await readLevel(
    prisma,
    descriptor,
    Array.isArray(domain) ? domain : [],
    limit,
    offset,
    {
      aggregates,
      groupby,
      order,
      openingInfo: Array.isArray(kwargs.opening_info)
        ? (kwargs.opening_info as OpeningInfo[])
        : undefined,
      autoUnfold: kwargs.auto_unfold === true,
      unfoldSpec: kwargs.unfold_read_specification ?? {},
      unfoldDefaultLimit: numberOrUndefined(kwargs.unfold_read_default_limit) ?? 80,
      maxOpened: numberOrUndefined(context.max_number_opened_groups) ?? 10,
      context: kwargs.context,
    },
  );
  await addGroupbyValues(
    prisma,
    descriptor,
    isRecord(kwargs.groupby_read_specification) ? kwargs.groupby_read_specification : undefined,
    groupby,
    result.groups,
  );
  return result;
}
