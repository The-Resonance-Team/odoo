// Pure port of the data_recycle.model rule domain and search plan.
// Source: odoo-old/addons/data_recycle/models/data_recycle_model.py
// (pinned 67611077d3ee):
//   _recycle_records :130-141
//   split_every       odoo/tools/misc.py:630-640
// The ORM search, the recordset and the batch commits stay in the caller.

import type { Relativedelta, RelativedeltaUnit } from './date-delta';
import {
  formatCalendarDate,
  formatNaiveDateTime,
  negateRelativedelta,
  shiftCalendarDate,
  shiftNaiveDateTime,
} from './date-delta';
import { parsePythonLiteral } from './python-literal';

/** An Odoo domain: leaves are arrays, and '|', '&' and '!' are operators. */
export type Domain = readonly unknown[];

export interface RecycleTimeField {
  /** ir.model.fields name, e.g. 'date'. */
  readonly name: string;
  /** ir.model.fields ttype; only 'date' takes the date branch. */
  readonly type: string;
}

export interface RecycleRuleInput {
  /** data_recycle.model.domain, a Python literal such as "[('name', '=', 'x')]". */
  readonly domain?: string | null;
  readonly timeField?: RecycleTimeField | null;
  readonly timeFieldDelta?: number | null;
  readonly timeFieldDeltaUnit?: string | null;
  /** fields.Date.today() or fields.Datetime.now(), supplied by the caller. */
  readonly now: Date;
}

export interface RecycleSearchInput extends RecycleRuleInput {
  readonly includeArchived?: boolean;
}

export interface RecycleSearchPlan {
  readonly domain: Domain;
  /** Model search active_test: false when include_archived is set (:139-140). */
  readonly activeTest: boolean;
}

const RELATIVEDELTA_UNITS: readonly RelativedeltaUnit[] = ['days', 'weeks', 'months', 'years'];

function toRelativedelta(unit: string, amount: number): Relativedelta {
  if (!RELATIVEDELTA_UNITS.includes(unit as RelativedeltaUnit)) {
    // relativedelta(**{unit: amount}) raises TypeError for an unknown unit.
    throw new Error(`unexpected relativedelta unit ${JSON.stringify(unit)}`);
  }
  return { [unit]: amount } as Relativedelta;
}

// Domain() accepts a list of leaves, a single leaf tuple, or True. A bare
// three-item sequence whose first two items are strings is one leaf; the
// false domain has no faithful representation in a plain list and is refused.
function toDomain(value: unknown): Domain {
  if (value === true) {
    return [];
  }
  if (Array.isArray(value)) {
    if (value.length === 3 && typeof value[0] === 'string' && typeof value[1] === 'string') {
      return [value];
    }
    return value;
  }
  throw new Error(`invalid domain literal: ${JSON.stringify(value)}`);
}

/**
 * The rule domain of _recycle_records (:130-137): the stored domain (True for
 * an empty string or '[]'), and when a time field, a non-zero delta and a unit
 * are set, the bound time field condition `<= now - delta`. A 'date' time field
 * compares calendar dates; any other type compares naive datetimes.
 */
export function buildRecycleRuleDomain(input: RecycleRuleInput): Domain {
  const source = input.domain;
  let domain: Domain = source && source !== '[]' ? toDomain(parsePythonLiteral(source)) : [];
  const { timeField, timeFieldDelta, timeFieldDeltaUnit } = input;
  // Python truthiness: a missing field, a zero delta or an empty unit skip the
  // time condition (:131).
  if (timeField && timeFieldDelta && timeFieldDeltaUnit) {
    const delta = negateRelativedelta(toRelativedelta(timeFieldDeltaUnit, timeFieldDelta));
    const bound =
      timeField.type === 'date'
        ? shiftCalendarDate(formatCalendarDate(input.now), delta)
        : formatNaiveDateTime(shiftNaiveDateTime(input.now, delta));
    domain = [...domain, [timeField.name, '<=', bound]];
  }
  return domain;
}

/**
 * The search plan of _recycle_records (:130-141): the rule domain plus whether
 * archived records are searched too.
 */
export function planRecycleSearch(input: RecycleSearchInput): RecycleSearchPlan {
  return { domain: buildRecycleRuleDomain(input), activeTest: !input.includeArchived };
}

/**
 * odoo.tools.split_every (odoo/tools/misc.py:630-640): chunks of at most
 * `size` items. A size of 0 yields nothing, like islice(iterator, 0); a
 * negative size raises like islice.
 */
export function splitEvery<T>(size: number, items: Iterable<T>): T[][] {
  if (!Number.isInteger(size) || size < 0) {
    throw new Error(`split_every size must be a non-negative integer, got ${size}`);
  }
  if (size === 0) {
    return [];
  }
  const list = [...items];
  const chunks: T[][] = [];
  for (let start = 0; start < list.length; start += size) {
    chunks.push(list.slice(start, start + size));
  }
  return chunks;
}
