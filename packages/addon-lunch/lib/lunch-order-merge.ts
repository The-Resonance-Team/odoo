// Pure port of the lunch.order merge machinery: _extract_toppings,
// _find_matching_lines, create, write and update_quantity
// (addons/lunch/models/lunch_order.py, pinned 67611077d3ee). Writes, cache
// invalidation and wallet raises stay with the caller.

import type { CalendarDate } from './dates';

/** A many2many command: (operation, id, payload). */
export type ToppingCommand = readonly [number, number, ...unknown[]];
export type ToppingValue = readonly number[] | readonly ToppingCommand[] | false | null | undefined;

/**
 * The many2many convert_to_cache for the commands the lunch flows use:
 * 6 (replace), 5 (clear), 4 (link), 3 (unlink).
 */
export function convertToppingIds(value: ToppingValue): number[] {
  if (!value) return [];
  if (value.every((item) => typeof item === 'number')) return [...(value as readonly number[])];
  const ids: number[] = [];
  for (const command of value as readonly ToppingCommand[]) {
    const [operation, recordId, payload] = command;
    if (operation === 6) ids.splice(0, ids.length, ...((payload as readonly number[]) ?? []));
    else if (operation === 5) ids.splice(0, ids.length);
    else if (operation === 4) ids.push(recordId);
    else if (operation === 3) {
      const index = ids.indexOf(recordId);
      if (index !== -1) ids.splice(index, 1);
    }
  }
  return ids;
}

export interface ExtractedToppings {
  readonly values: Record<string, unknown>;
  readonly toppingIds: readonly number[];
}

/**
 * _extract_toppings: concatenate the three topping fields for the order.
 * With existing ids (an existing record) an absent field keeps the record's
 * toppings; on create it contributes nothing.
 */
export function extractToppings(
  values: Readonly<Record<string, unknown>>,
  existingToppingIdsByCategory:
    | readonly [readonly number[], readonly number[], readonly number[]]
    | null,
): ExtractedToppings {
  const remaining: Record<string, unknown> = { ...values };
  const toppingIds: number[] = [];
  for (let index = 1; index <= 3; index += 1) {
    const field = `topping_ids_${index}`;
    const toppingValues = remaining[field];
    if (existingToppingIdsByCategory) {
      if (toppingValues) {
        toppingIds.push(...convertToppingIds(toppingValues as ToppingValue));
        delete remaining[field];
      } else {
        toppingIds.push(...(existingToppingIdsByCategory[index - 1] ?? []));
      }
    } else if (toppingValues) {
      toppingIds.push(...convertToppingIds(toppingValues as ToppingValue));
      delete remaining[field];
    }
  }
  return { values: remaining, toppingIds };
}

export interface OrderMatchLine {
  readonly id: number;
  readonly userId: number | null;
  readonly productId: number | null;
  readonly date: CalendarDate;
  readonly note: string | null;
  readonly locationId: number | null;
  readonly state: string;
  /** The union of topping_ids_1..3, in ascending id order like a recordset.ids. */
  readonly toppingIds: readonly number[];
}

export interface OrderMatchValues {
  readonly userId?: number | null;
  readonly productId?: number | null;
  readonly date?: CalendarDate;
  readonly note?: string | null;
  readonly locationId?: number | null;
  readonly state?: string | null;
  readonly toppings?: readonly number[];
}

export interface OrderMatchDefaults {
  readonly userId: number | null;
  readonly locationId: number | null;
  readonly today: CalendarDate;
}

function sameIds(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

/**
 * _find_matching_lines: the lines of the default user, product, date, note and
 * location (or the given values), optionally in one state, whose topping union
 * equals the requested toppings exactly.
 */
export function findMatchingLines(
  values: OrderMatchValues,
  defaults: OrderMatchDefaults,
  lines: readonly OrderMatchLine[],
): readonly number[] {
  // Odoo's dict.get keeps an explicitly present False; undefined is absent.
  const userId = values.userId !== undefined ? values.userId : defaults.userId;
  const productId = values.productId !== undefined ? values.productId : null;
  const date = values.date !== undefined ? values.date : defaults.today;
  const note = (values.note !== undefined ? values.note : null) || null;
  const locationId = values.locationId !== undefined ? values.locationId : defaults.locationId;
  const state = values.state;
  const toppings = values.toppings ?? [];
  return lines
    .filter(
      (line) =>
        line.userId === userId &&
        line.productId === productId &&
        line.date === date &&
        (line.note || null) === note &&
        line.locationId === locationId &&
        (!state || line.state === state) &&
        sameIds(line.toppingIds, toppings),
    )
    .map((line) => line.id);
}

export type OrderCreateDecision =
  | { readonly action: 'merge'; readonly lineIds: readonly number[] }
  | { readonly action: 'create'; readonly values: Record<string, unknown> };

/**
 * One iteration of lunch.order.create: a matching new line is incremented
 * (all matches, as Odoo updates every match) instead of creating a record.
 */
export function decideOrderCreate(values: {
  readonly values: Readonly<Record<string, unknown>>;
  readonly lines: readonly OrderMatchLine[];
  readonly defaults: OrderMatchDefaults;
}): OrderCreateDecision {
  const extracted = extractToppings(values.values, null);
  const lineIds = findMatchingLines(
    { ...values.values, toppings: extracted.toppingIds, state: 'new' },
    values.defaults,
    values.lines,
  );
  if (lineIds.length) return { action: 'merge', lineIds };
  return { action: 'create', values: { ...values.values } };
}

export interface OrderWriteLine extends OrderMatchLine {
  readonly quantity: number;
  readonly toppingIdsByCategory: readonly [readonly number[], readonly number[], readonly number[]];
}

export interface OrderWritePlan {
  readonly deactivateLineIds: readonly number[];
  readonly quantityIncrements: readonly { readonly lineId: number; readonly increment: number }[];
  readonly writeValues: Record<string, unknown>;
  readonly writeLineIds: readonly number[];
}

/**
 * lunch.order.write: with a note, topping or state change, mergeable lines are
 * folded into their matching line and deactivated. A line never matches
 * itself. Sent and confirmed lines are neither sources nor quantity targets.
 */
export function planOrderWrite(values: {
  readonly lines: readonly OrderWriteLine[];
  readonly values: Readonly<Record<string, unknown>>;
  readonly defaults: OrderMatchDefaults;
}): OrderWritePlan {
  const changeTopping =
    'topping_ids_1' in values.values ||
    'topping_ids_2' in values.values ||
    'topping_ids_3' in values.values;
  const mergeNeeded = 'note' in values.values || changeTopping || 'state' in values.values;

  if (!mergeNeeded) {
    return {
      deactivateLineIds: [],
      quantityIncrements: [],
      writeValues: { ...values.values },
      writeLineIds: values.lines.map((line) => line.id),
    };
  }

  const workingValues: Record<string, unknown> = { ...values.values };
  const deactivate = new Set<number>();
  const quantityIncrements: { lineId: number; increment: number }[] = [];

  for (const line of values.lines) {
    if (line.state === 'sent' || line.state === 'confirmed') continue;
    const extracted = extractToppings(workingValues, line.toppingIdsByCategory);
    if (changeTopping) {
      workingValues.topping_ids_1 = [[6, 0, extracted.toppingIds]];
    }
    const matching = findMatchingLines(
      {
        // Odoo falls back to the line's own user and product, and the user's
        // default location, not to the line's location.
        userId:
          workingValues.user_id !== undefined
            ? (workingValues.user_id as number | null)
            : line.userId,
        productId:
          workingValues.product_id !== undefined
            ? (workingValues.product_id as number | null)
            : line.productId,
        note: workingValues.note !== undefined ? (workingValues.note as string | null) : line.note,
        toppings: extracted.toppingIds,
        locationId:
          workingValues.lunch_location_id !== undefined
            ? (workingValues.lunch_location_id as number | null)
            : values.defaults.locationId,
        state: workingValues.state as string | null | undefined,
      },
      values.defaults,
      values.lines,
    ).filter((id) => id !== line.id);
    if (matching.length) {
      deactivate.add(line.id);
      for (const id of matching) {
        quantityIncrements.push({ lineId: id, increment: line.quantity });
      }
    }
  }

  return {
    deactivateLineIds: [...deactivate],
    quantityIncrements,
    writeValues: workingValues,
    writeLineIds: values.lines.filter((line) => !deactivate.has(line.id)).map((line) => line.id),
  };
}

export interface QuantityUpdate {
  readonly lineId: number;
  readonly active?: boolean;
  readonly quantity?: number;
}

/** update_quantity: sent and confirmed lines are untouched; a non-positive quantity deactivates. */
export function planUpdateQuantity(values: {
  readonly lines: readonly {
    readonly id: number;
    readonly state: string;
    readonly quantity: number;
  }[];
  readonly increment: number;
}): readonly QuantityUpdate[] {
  return values.lines
    .filter((line) => line.state !== 'sent' && line.state !== 'confirmed')
    .map((line) =>
      line.quantity <= -values.increment
        ? { lineId: line.id, active: false }
        : { lineId: line.id, quantity: line.quantity + values.increment },
    );
}
