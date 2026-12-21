import { bucketBounds, groupLabel, serializeDate } from './web.groupby';

import type { AggregateSpec, GroupRow, GroupbySpec } from './web.groupby';
import type { ModelDescriptor } from './web.models';
import type { OrmRecord } from './web.types';

/** A group after formatting: the webclient dict, its server value and its domain. */
export interface FormattedGroup {
  readonly dict: Record<string, unknown>;
  /** The value the client sends back in opening_info. */
  readonly serverValue: unknown;
  readonly domain: unknown[];
}

/** A number argument: Odoo's int|None parameters, where false means "unset". */
export function numberOrUndefined(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Two Odoo domains ANDed: prefix-notation concatenation is conjunction. */
export function andDomains(...domains: readonly (unknown[] | undefined)[]): unknown[] {
  return domains.filter((domain): domain is unknown[] => Array.isArray(domain)).flat();
}

function comparisonValue(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

/** Odoo's SQL ordering: numbers numerically, everything else as text. */
export function compareValues(left: unknown, right: unknown): number {
  const a = comparisonValue(left);
  const b = comparisonValue(right);
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  const textA = String(a ?? '');
  const textB = String(b ?? '');
  return textA < textB ? -1 : textA > textB ? 1 : 0;
}

function isNull(value: unknown): boolean {
  return value === false || value === null || value === undefined;
}

/**
 * One aggregate over a group's records: the SQL aggregate functions Odoo
 * accepts in a read_group (odoo/orm/models.py READ_GROUP_AGGREGATE).
 */
export function aggregateValue(aggregate: AggregateSpec, records: readonly OrmRecord[]): unknown {
  if (aggregate.spec === '__count') return records.length;
  const values = records
    .map((record) => record[aggregate.field] ?? false)
    .filter((value) => !isNull(value));
  switch (aggregate.fn) {
    case 'sum':
      return values.reduce<number>((sum, value) => sum + Number(value), 0);
    case 'avg':
      return values.length === 0
        ? null
        : values.reduce<number>((sum, value) => sum + Number(value), 0) / values.length;
    case 'min':
      return values.length === 0
        ? null
        : values.reduce((best, value) => (compareValues(value, best) < 0 ? value : best));
    case 'max':
      return values.length === 0
        ? null
        : values.reduce((best, value) => (compareValues(value, best) > 0 ? value : best));
    case 'bool_and':
      return values.every(Boolean);
    case 'bool_or':
      return values.some(Boolean);
    case 'count':
      return values.length;
    case 'count_distinct':
      return new Set(values.map((value) => JSON.stringify(value))).size;
    case 'array_agg_distinct':
      return [
        ...new Map(values.map((value) => [JSON.stringify(value), comparisonValue(value)])).values(),
      ];
    default:
      // array_agg: Odoo returns ids for relational columns.
      return values.map(comparisonValue);
  }
}

interface OrderTerm {
  readonly group: boolean;
  readonly spec: string;
  readonly desc: boolean;
  readonly nullsFirst?: boolean;
}

/** Odoo's order string parsed for group ordering (_get_read_group_order). */
function orderTerms(
  order: string | undefined,
  groupby: GroupbySpec[],
  aggregates: AggregateSpec[],
): OrderTerm[] {
  const terms: OrderTerm[] = [];
  const field = groupby[0].field;
  for (const part of order ? order.split(',') : []) {
    const [name, direction, nulls, placement] = part.trim().split(/\s+/);
    if (!name) continue;
    const desc = direction?.toLowerCase() === 'desc';
    const nullsFirst =
      nulls?.toLowerCase() === 'nulls' ? placement?.toLowerCase() === 'first' : undefined;
    if (name === field || name.startsWith(field + ':')) {
      terms.push({ group: true, spec: name, desc, nullsFirst });
    } else {
      const aggregate = aggregates.find((item) => item.spec.startsWith(name + ':'));
      if (aggregate) terms.push({ group: false, spec: aggregate.spec, desc, nullsFirst });
    }
  }
  // Remaining groupby fields are ordered ascending, like Odoo's order_spec + groupby.
  if (!terms.some((term) => term.group))
    terms.push({ group: true, spec: groupby[0].spec, desc: false });
  return terms;
}

/** Sort groups with Odoo's order rules (Postgres NULLS LAST ascending, FIRST descending). */
export function sortGroups(
  rows: GroupRow[],
  groupby: GroupbySpec[],
  aggregates: AggregateSpec[],
  order: string | undefined,
): GroupRow[] {
  const terms = orderTerms(order, groupby, aggregates);
  const aggregateBySpec = new Map(aggregates.map((aggregate) => [aggregate.spec, aggregate]));
  const valueOf = (row: GroupRow, term: OrderTerm): unknown => {
    if (term.group) return row.value;
    const aggregate = aggregateBySpec.get(term.spec);
    return aggregate ? aggregateValue(aggregate, row.records) : undefined;
  };
  return [...rows].sort((left, right) => {
    for (const term of terms) {
      const a = valueOf(left, term);
      const b = valueOf(right, term);
      const nullsFirst = term.nullsFirst ?? term.desc;
      if (isNull(a) || isNull(b)) {
        if (isNull(a) && isNull(b)) continue;
        return (isNull(a) ? 1 : -1) * (nullsFirst ? -1 : 1);
      }
      const comparison = compareValues(a, b) * (term.desc ? -1 : 1);
      if (comparison !== 0) return comparison;
    }
    return 0;
  });
}

/**
 * Odoo's group length (_formatted_read_group_with_length): an empty page is 0,
 * a full page counts the groups past the limit (ignoring offset, like Odoo),
 * a partial page reports offset plus its own length.
 */
export function groupLength(
  shown: number,
  offset: number,
  limit: number | undefined,
  total: number,
): number {
  if (shown === 0) return 0;
  if (limit !== undefined && limit > 0 && shown === limit) {
    return limit + Math.max(total - limit, 0);
  }
  return shown + offset;
}

/**
 * One formatted group (odoo _web_read_group_format): the groupby value, the
 * extra domain and the aggregates.
 */
export function formatGroup(
  descriptor: ModelDescriptor,
  spec: GroupbySpec,
  aggregates: readonly AggregateSpec[],
  row: GroupRow,
): FormattedGroup {
  const metadata = descriptor.fields[spec.field];
  const dict: Record<string, unknown> = {};
  let domain: unknown[];
  let serverValue: unknown = row.value;
  const isTimeGranularity =
    spec.granularity !== undefined &&
    ['hour', 'day', 'week', 'month', 'quarter', 'year'].includes(spec.granularity);
  if ((metadata.type === 'date' || metadata.type === 'datetime') && isTimeGranularity) {
    if (typeof row.value !== 'string') {
      dict[spec.spec] = false;
      domain = [[spec.field, '=', false]];
      serverValue = false;
    } else {
      const start = new Date(row.value.replace(' ', 'T') + 'Z');
      const { end } = bucketBounds(start, spec.granularity);
      dict[spec.spec] = [row.value, groupLabel(start, spec.granularity)];
      domain = [
        [spec.field, '>=', row.value],
        [spec.field, '<', serializeDate(end, metadata.type)],
      ];
    }
  } else if (metadata.type === 'many2one') {
    const pair = Array.isArray(row.value)
      ? row.value
      : row.value === false
        ? false
        : [row.value, ''];
    dict[spec.spec] = pair;
    serverValue = pair === false ? false : pair[0];
    domain = [[spec.field, '=', pair === false ? false : pair[0]]];
  } else {
    dict[spec.spec] = row.value;
    domain = [[spec.field, '=', row.value]];
  }
  dict.__extra_domain = domain;
  for (const aggregate of aggregates) {
    dict[aggregate.spec] = aggregateValue(aggregate, row.records);
  }
  return { dict, serverValue, domain };
}
