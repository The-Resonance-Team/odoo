// Port of the restaurant order behavior
// (odoo-old/addons/pos_restaurant/static/src/app/models/pos_order.js and
// models/pos_order.py). The order/line recordsets, their ORM fields and the
// UI state object stay with the caller; the decisions below take plain values.

import { tableIsParent, type TableLookup } from './restaurant-table';

/** Amount due per guest; 0 guests yields 0 instead of dividing by zero. */
export function amountPerGuest(totalDue: number, numCustomers: number): number {
  if (numCustomers === 0) {
    return 0;
  }
  return totalDue / numCustomers;
}

/** A guest count is never below one (setCustomerCount). */
export function clampCustomerCount(count: number): number {
  return Math.max(count, 1);
}

/** A table order is never empty, even without lines (isEmptyOrder). */
export function isEmptyOrder(isRestaurant: boolean, hasTable: boolean, isEmpty: boolean): boolean {
  if (isRestaurant && hasTable) {
    return false;
  }
  return isEmpty;
}

/** A draft order without table or refund can become a direct sale. */
export function isDirectSaleCandidate(order: {
  isRestaurant: boolean;
  hasTable: boolean;
  state: string;
  isRefund: boolean;
}): boolean {
  return Boolean(
    order.isRestaurant && !order.hasTable && order.state === 'draft' && !order.isRefund,
  );
}

/** A direct-sale candidate without a floating order name is a direct sale. */
export function isDirectSale(
  candidate: boolean,
  floatingOrderName: string | null | undefined,
): boolean {
  return candidate && !floatingOrderName;
}

/** A direct sale that already has content. */
export function isFilledDirectSale(directSale: boolean, isEmpty: boolean): boolean {
  return directSale && !isEmpty;
}

/** Restaurant orders are booked unless they are direct sales. */
export function isBooked(
  superIsBooked: boolean,
  isRestaurant: boolean,
  directSale: boolean,
): boolean {
  if (isRestaurant) {
    return superIsBooked || !directSale;
  }
  return superIsBooked;
}

/** A paid order with an unpaid tip is still tipped after payment. */
export function isTippedAfterPayment(order: {
  state: string;
  setTipAfterPayment: boolean;
  totalDue: number;
  amountPaid: number;
}): boolean {
  return order.state === 'paid' && order.setTipAfterPayment && order.totalDue !== order.amountPaid;
}

export interface OrderTable {
  id: number;
  tableNumber: number;
  floorId?: number | null;
  parentId?: number | null;
}

/**
 * The restaurant order name: "Direct Sale", or "T <table> & <child> - <tracking>"
 * for a table order, null when the base getName() applies.
 */
export function restaurantOrderName(input: {
  isRestaurant: boolean;
  directSale: boolean;
  table: OrderTable | null | undefined;
  tables: readonly OrderTable[];
  trackingNumber: string | number;
}): string | null {
  const { isRestaurant, directSale, table, tables, trackingNumber } = input;
  if (!isRestaurant) {
    return null;
  }
  if (directSale) {
    return 'Direct Sale';
  }
  if (!table) {
    return null;
  }
  const byId: TableLookup = (id) => {
    const found = tables.find((t) => t.id === id);
    return found ? { id: found.id, parentId: found.parentId } : undefined;
  };
  const childTables = tables.filter(
    (t) =>
      t.floorId != null &&
      t.floorId === table.floorId &&
      tableIsParent(table.id, { id: t.id, parentId: t.parentId }, byId),
  );
  let name = 'T ' + table.tableNumber.toString();
  for (const childTable of childTables) {
    name += ` & ${childTable.tableNumber}`;
  }
  name += ` - ${trackingNumber}`;
  return name;
}

/**
 * The floating order name after setting a partner: direct sales (or an order
 * still named after the previous partner) follow the new partner's name.
 */
export function floatingOrderNameAfterPartner(input: {
  isDirectSaleCandidate: boolean;
  isDirectSale: boolean;
  floatingOrderName: string | null | undefined;
  partnerName: string | null | undefined;
  newPartnerName: string | null | undefined;
}): string | null | undefined {
  const {
    isDirectSaleCandidate: candidate,
    isDirectSale: directSale,
    floatingOrderName,
    partnerName,
    newPartnerName,
  } = input;
  const isPreviouslyPartnerName = !!partnerName && floatingOrderName === partnerName;
  if (candidate && (directSale || isPreviouslyPartnerName)) {
    return newPartnerName ? newPartnerName : '';
  }
  return floatingOrderName;
}

/** Next course index: the highest existing index plus one. */
export function nextCourseIndex(courses: readonly { index: number }[]): number {
  return (
    courses.reduce((maxIndex, course) => (course.index > maxIndex ? course.index : maxIndex), 0) + 1
  );
}

export interface SortableCourse {
  index: number;
  sequence?: number;
}

/**
 * Courses sorted by backend sequence when both have one, then by index;
 * otherwise by index only (pos_order.js `courses` getter).
 */
export function sortCourses<T extends SortableCourse>(courses: readonly T[]): T[] {
  return [...courses].sort((a, b) => {
    const aHasSeq = a.sequence !== undefined;
    const bHasSeq = b.sequence !== undefined;

    if (aHasSeq && bHasSeq) {
      return (a.sequence as number) - (b.sequence as number) || a.index - b.index;
    }

    // If only one has sequence, keep original order (don't force top/bottom)
    if (aHasSeq !== bHasSeq) {
      return a.index - b.index;
    }

    return a.index - b.index;
  });
}

export interface CourseCleanupInput {
  uuid: string;
  index: number;
  fired?: boolean;
  name: string;
  /** The backend pos.course id when the course was created by the backend. */
  backendCourseId?: number | null;
  lineIds: readonly string[];
}

export interface CleanupLine {
  courseUuid?: string | null;
  comboParentId?: number | null;
}

export interface CourseCleanupResult {
  /** The kept courses, reindexed and renamed in place like Odoo does. */
  courses: CourseCleanupInput[];
  removed: CourseCleanupInput[];
  /** True when the course list length changed (Odoo reassigns course_ids). */
  coursesChanged: boolean;
}

/**
 * Remove empty courses before the last fired one, reindex the rest and rename
 * the ones without a backend course (cleanCourses).
 */
export function cleanCourses(
  courses: CourseCleanupInput[],
  lines: readonly CleanupLine[],
  options: { useCourseAllocation: boolean },
): CourseCleanupResult {
  if (courses.length === 0) {
    return { courses: [], removed: [], coursesChanged: false };
  }
  let lastFiredIndex = -1;
  for (let i = courses.length - 1; i >= 0; i--) {
    if (courses[i].fired) {
      lastFiredIndex = i;
      break;
    }
  }
  const originalLength = courses.length;
  const removed: CourseCleanupInput[] = [];
  const cleaned = courses.filter((course, index) => {
    const hasLines = lines.some((line) => !line.comboParentId && line.courseUuid === course.uuid);
    const shouldKeep = index <= lastFiredIndex || (hasLines && course.lineIds.length > 0);
    if (!shouldKeep) {
      removed.push(course);
    }
    return shouldKeep;
  });
  cleaned.forEach((course, newIndex) => {
    course.index = newIndex + 1;
    if (!options.useCourseAllocation && !course.backendCourseId) {
      course.name = 'Course ' + course.index;
    }
  });
  return { courses: cleaned, removed, coursesChanged: cleaned.length !== originalLength };
}

const MS_PER_MINUTE = 60000;

/** "1h30'", "1h" or "30'"; null when there is nothing to show. */
export function formatOrderDuration(startMs: number, endMs: number): string | null {
  const durationMinutes = Math.floor((endMs - startMs) / MS_PER_MINUTE);
  if (durationMinutes <= 0) {
    return null;
  }
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;
  if (hours) {
    return minutes ? `${hours}h${minutes}'` : `${hours}h`;
  }
  return `${minutes}'`;
}

/**
 * The Python duration compute: empty without a table, from the creation date
 * to now for a draft order and to the order date otherwise.
 */
export function computeOrderDuration(input: {
  hasTable: boolean;
  state: string;
  createDate: number | null;
  dateOrder: number | null;
  now: number;
}): string {
  const { hasTable, state, createDate, dateOrder, now } = input;
  if (!hasTable || createDate == null) {
    return '';
  }
  const endTime = state === 'draft' ? now : dateOrder;
  if (endTime == null) {
    return '';
  }
  return formatOrderDuration(createDate, endTime) ?? '';
}

/** Duration of a table's open order, false when there is none (restaurant_table.js). */
export function tableOrderDuration(
  startMs: number | null,
  endMs: number | null,
  now: number,
  state: string,
): string | false {
  // The source checks a luxon DateTime object; a timestamp of 0 is still valid.
  if (startMs == null) {
    return false;
  }
  const endTime = endMs != null && state !== 'draft' ? endMs : now;
  return formatOrderDuration(startMs, endTime) ?? false;
}
