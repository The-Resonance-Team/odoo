// Pure ports of event.event booth computes.
// Source: odoo-old/addons/event_booth/models/event_event.py (pinned 67611077d3ee)
//   _compute_event_booth_ids                   :27-54
//   _get_booth_stat_count                      :56-67
//   _compute_event_booth_count                 :69-79
//   _compute_event_booth_category_ids          :81-84
//   _compute_event_booth_category_available_ids :86-89
// The ORM searches, read_group and one2many writes stay in the caller.

import { typeBoothCreateValues, type TypeBoothLine } from './type-booth';
import type { BoothState } from './booth';

/** One existing event.booth, reduced to what the sync and counts read. */
export interface BoothAvailability {
  readonly id: bigint;
  readonly isAvailable: boolean;
}

/** The values of one created event.booth (the type-booth whitelist). */
export interface EventBoothCreateValues {
  readonly name: string | null;
  readonly boothCategoryId: bigint | null;
}

export interface EventBoothSyncInput {
  readonly eventTypeId: bigint | null;
  readonly existingBooths: readonly BoothAvailability[];
  readonly typeBooths: readonly TypeBoothLine[];
}

/** The one2many commands of the sync, as data. */
export interface EventBoothSyncPlan {
  readonly unlinkIds: readonly bigint[];
  readonly createValues: readonly EventBoothCreateValues[];
}

/**
 * `_compute_event_booth_ids` (event_event.py:27-54): the onchange emulation
 * that synchronizes an event's booths from its event type. Available booths
 * are removed, template lines are added, reserved (unavailable) booths are
 * kept. The `event_booth_ids = False` branch for an event without type and
 * booths is the empty plan. Odoo assigns unlink commands then create
 * commands; the plan keeps that order.
 */
export function planEventBoothSync(input: EventBoothSyncInput): EventBoothSyncPlan {
  const unlinkIds = input.existingBooths
    .filter((booth) => booth.isAvailable)
    .map((booth) => booth.id);
  const createValues =
    input.eventTypeId !== null && input.typeBooths.length > 0
      ? input.typeBooths.map(typeBoothCreateValues)
      : [];
  return { unlinkIds, createValues };
}

/** One row of the `event.booth` read_group: event, state and count. */
export interface BoothStatRow {
  readonly eventId: bigint;
  readonly state: BoothState;
  readonly count: number;
}

/** The two maps `_get_booth_stat_count` returns. */
export interface BoothStatCounts {
  readonly availableCountByEvent: ReadonlyMap<bigint, number>;
  readonly totalCountByEvent: ReadonlyMap<bigint, number>;
}

/**
 * `_get_booth_stat_count` (event_event.py:56-67): aggregates the grouped
 * rows by event id. The grouping yields one row per event and state, so the
 * available count is the 'available' row and the total sums every row.
 */
export function getBoothStatCount(rows: readonly BoothStatRow[]): BoothStatCounts {
  const availableCountByEvent = new Map<bigint, number>();
  const totalCountByEvent = new Map<bigint, number>();
  for (const row of rows) {
    if (row.state === 'available') {
      availableCountByEvent.set(row.eventId, row.count);
    }
    totalCountByEvent.set(row.eventId, (totalCountByEvent.get(row.eventId) ?? 0) + row.count);
  }
  return { availableCountByEvent, totalCountByEvent };
}

export interface EventBoothCount {
  readonly total: number;
  readonly available: number;
}

/** An event that exists: the grouped counts answer. */
export interface StoredEventBoothCountInput {
  readonly eventId: bigint;
  readonly statCounts: BoothStatCounts;
}

/** A new event (no id, e.g. in onchange): its in-memory booths answer. */
export interface NewEventBoothCountInput {
  readonly eventId: null;
  readonly booths: readonly { readonly isAvailable: boolean }[];
}

export type EventBoothCountInput = StoredEventBoothCountInput | NewEventBoothCountInput;

/**
 * `_compute_event_booth_count` (event_event.py:69-79): a stored event reads
 * the grouped counts (missing events are zero); a new event counts its booths
 * in memory.
 */
export function computeEventBoothCount(input: EventBoothCountInput): EventBoothCount {
  if (input.eventId !== null) {
    return {
      total: input.statCounts.totalCountByEvent.get(input.eventId) ?? 0,
      available: input.statCounts.availableCountByEvent.get(input.eventId) ?? 0,
    };
  }
  return {
    total: input.booths.length,
    available: input.booths.filter((booth) => booth.isAvailable).length,
  };
}

/** One event.booth, reduced to the category compute fields. */
export interface BoothCategoryLine {
  readonly boothCategoryId: bigint | null;
  readonly isAvailable: boolean;
}

/** `mapped('booth_category_id')`: distinct categories, empty ones dropped. */
function uniqueCategoryIds(booths: readonly BoothCategoryLine[]): readonly bigint[] {
  const ids: bigint[] = [];
  for (const booth of booths) {
    if (booth.boothCategoryId !== null && !ids.includes(booth.boothCategoryId)) {
      ids.push(booth.boothCategoryId);
    }
  }
  return ids;
}

/**
 * `_compute_event_booth_category_ids` (event_event.py:81-84): the distinct
 * categories of the event's booths. Odoo returns a recordset whose order
 * `mapped` documents as arbitrary; the port keeps first-appearance order.
 */
export function computeEventBoothCategoryIds(
  booths: readonly BoothCategoryLine[],
): readonly bigint[] {
  return uniqueCategoryIds(booths);
}

/**
 * `_compute_event_booth_category_available_ids` (event_event.py:86-89): the
 * distinct categories of the available booths only.
 */
export function computeEventBoothCategoryAvailableIds(
  booths: readonly BoothCategoryLine[],
): readonly bigint[] {
  return uniqueCategoryIds(booths.filter((booth) => booth.isAvailable));
}
