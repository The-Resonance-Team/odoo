// Pure port of lunch.supplier availability, buttons and form-write helpers
// (addons/lunch/models/lunch_supplier.py, pinned 67611077d3ee). The recordset,
// crons, mail sending and writes stay with the caller; the cron plan is in
// lunch-supplier-cron.

import {
  andDomains,
  domainLeaf,
  orDomains,
  type OdooDomain,
  type Weekdays,
  WEEKDAY_TO_NAME,
  WORK_WEEK,
} from './common';
import {
  calendarDateAt,
  type CalendarDate,
  floatToTime,
  wallClockToUtc,
  weekdayIndexOf,
} from './dates';

export const SUPPLIER_SEND_BY = { phone: 'Phone', mail: 'Email' } as const;
export type SupplierSendBy = keyof typeof SUPPLIER_SEND_BY;

export const TOPPING_QUANTITIES = {
  '0_more': 'None or More',
  '1_more': 'One or More',
  '1': 'Only One',
} as const;
export type ToppingQuantity = keyof typeof TOPPING_QUANTITIES;

export const SUPPLIER_DELIVERY = {
  delivery: 'Delivery',
  no_delivery: 'No Delivery',
} as const;
export type SupplierDelivery = keyof typeof SUPPLIER_DELIVERY;

/** The ir.cron fields whose write re-syncs the supplier cron (CRON_DEPENDS). */
export const SUPPLIER_CRON_DEPENDS = [
  'name',
  'active',
  'send_by',
  'automatic_email_time',
  'tz',
] as const;

export interface SupplierDefaults {
  readonly sendBy: 'phone';
  readonly automaticEmailTime: number;
  readonly weekdays: Weekdays;
  readonly toppingLabels: readonly [string, string, string];
  readonly toppingQuantities: readonly [ToppingQuantity, ToppingQuantity, ToppingQuantity];
  readonly delivery: 'no_delivery';
  readonly timeZone: string;
  readonly active: true;
}

/** The field defaults of lunch.supplier; the timezone falls back to UTC. */
export function computeSupplierDefaults(userTimeZone: string | null): SupplierDefaults {
  return {
    sendBy: 'phone',
    automaticEmailTime: 12.0,
    weekdays: WORK_WEEK,
    toppingLabels: ['Extras', 'Beverages', 'Extra Label 3'],
    toppingQuantities: ['0_more', '0_more', '0_more'],
    delivery: 'no_delivery',
    timeZone: userTimeZone || 'UTC',
    active: true,
  };
}

export function computeSupplierDisplayName(values: {
  readonly name: string;
  readonly phone: string | null;
}): string {
  return values.phone ? `${values.name} ${values.phone}` : values.name;
}

export interface SupplierAvailabilityValues {
  readonly recurrencyEndDate: CalendarDate | null;
  readonly weekdays: Weekdays;
}

/** _available_on_date: the end date is exclusive and the weekday must be on. */
export function computeSupplierAvailableOnDate(
  values: SupplierAvailabilityValues,
  date: CalendarDate,
): boolean {
  const weekday = WEEKDAY_TO_NAME[weekdayIndexOf(date)];
  return (
    !(values.recurrencyEndDate && date >= values.recurrencyEndDate) && values.weekdays[weekday]
  );
}

/** _compute_available_today: the local date of now in the supplier timezone. */
export function computeSupplierAvailableToday(values: {
  readonly now: Date;
  readonly timeZone: string;
  readonly recurrencyEndDate: CalendarDate | null;
  readonly weekdays: Weekdays;
}): boolean {
  return computeSupplierAvailableOnDate(values, calendarDateAt(values.now, values.timeZone));
}

/** _search_available_today: 'in' and 'not in' are implemented, others return null. */
export function searchSupplierAvailableToday(
  operator: string,
  value: unknown,
  today: CalendarDate,
): OdooDomain | null {
  if (operator !== 'in' && operator !== 'not in') return null;
  const fieldname = WEEKDAY_TO_NAME[weekdayIndexOf(today)];
  const truth = operator === 'in';
  const recurrencyDomain = orDomains(
    domainLeaf('recurrency_end_date', '=', false),
    domainLeaf('recurrency_end_date', truth ? '>' : '<', today),
  );
  return andDomains(recurrencyDomain, domainLeaf(fieldname, operator, value));
}

/** _compute_order_deadline_passed; today and now are supplied by the caller. */
export function computeSupplierOrderDeadlinePassed(values: {
  readonly now: Date;
  readonly today: CalendarDate;
  readonly timeZone: string;
  readonly automaticEmailTime: number;
  readonly sendBy: SupplierSendBy;
  readonly availableToday: boolean;
}): boolean {
  if (values.sendBy === 'mail') {
    const emailTime = wallClockToUtc(
      values.today,
      floatToTime(values.automaticEmailTime),
      values.timeZone,
    );
    return values.availableToday && values.now.getTime() > emailTime.getTime();
  }
  return !values.availableToday;
}

export interface SupplierOrderCountRow {
  readonly supplierId: number;
  readonly state: string;
  readonly count: number;
}

export interface SupplierButtons {
  readonly showOrderButton: boolean;
  readonly showConfirmButton: boolean;
}

/** _compute_buttons from the grouped order counts. */
export function computeSupplierButtons(
  rows: readonly SupplierOrderCountRow[],
  supplierIds: readonly number[],
): ReadonlyMap<number, SupplierButtons> {
  const counts = new Map<number, Map<string, number>>();
  for (const row of rows) {
    const byState = counts.get(row.supplierId) ?? new Map<string, number>();
    byState.set(row.state, row.count);
    counts.set(row.supplierId, byState);
  }
  const result = new Map<number, SupplierButtons>();
  for (const id of supplierIds) {
    const byState = counts.get(id);
    result.set(id, {
      showOrderButton: Boolean(byState?.get('ordered')),
      showConfirmButton: Boolean(byState?.get('sent')),
    });
  }
  return result;
}

/** A many2many command: (operation, id, payload). */
export type RelationalCommand = readonly [number, number, ...unknown[]];

/**
 * The create/write topping fixup: commands on topping_ids_2 and topping_ids_3
 * carry their category so a topping created through the supplier form lands
 * in the right column.
 */
export function applyToppingCategories(
  values: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...values };
  for (const [field, category] of [
    ['topping_ids_2', 2],
    ['topping_ids_3', 3],
  ] as const) {
    const commands = result[field];
    if (!Array.isArray(commands)) continue;
    result[field] = commands.map((command) => {
      if (!Array.isArray(command) || command.length < 3) return command;
      const payload = command[2];
      if (payload === null || typeof payload !== 'object') return command;
      return [
        command[0],
        command[1],
        { ...(payload as Record<string, unknown>), topping_category: category },
      ];
    });
  }
  return result;
}

export interface SupplierActiveRow {
  readonly id: number;
  readonly active: boolean;
}

export interface ProductSupplierRow {
  readonly id: number;
  readonly supplierId: number | null;
}

/** The product activation of lunch.supplier.write when 'active' changes. */
export function planSupplierProductActivation(values: {
  readonly suppliers: readonly SupplierActiveRow[];
  readonly products: readonly ProductSupplierRow[];
}): { readonly activate: readonly number[]; readonly deactivate: readonly number[] } {
  const activeIds = new Set(values.suppliers.filter((s) => s.active).map((s) => s.id));
  const inactiveIds = new Set(values.suppliers.filter((s) => !s.active).map((s) => s.id));
  return {
    activate: values.products
      .filter((p) => p.supplierId !== null && activeIds.has(p.supplierId))
      .map((p) => p.id),
    deactivate: values.products
      .filter((p) => p.supplierId !== null && inactiveIds.has(p.supplierId))
      .map((p) => p.id),
  };
}

export interface SupplierOrderDateRow {
  readonly id: number;
  readonly state: string;
  readonly date: CalendarDate;
}

/** _cancel_future_days: new and ordered orders on a removed weekday are cancelled. */
export function planCancelFutureDays(values: {
  readonly weekdays: readonly string[];
  readonly orders: readonly SupplierOrderDateRow[];
  readonly today: CalendarDate;
}): readonly number[] {
  const weekdayIndexes = values.weekdays.map((name) => WEEKDAY_TO_NAME.indexOf(name as never));
  return values.orders
    .filter(
      (order) =>
        (order.state === 'new' || order.state === 'ordered') &&
        order.date >= values.today &&
        weekdayIndexes.includes(weekdayIndexOf(order.date)),
    )
    .map((order) => order.id);
}
