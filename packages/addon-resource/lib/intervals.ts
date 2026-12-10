// Pure port of Odoo 20's interval engine.
// Source: odoo-old/odoo/tools/intervals.py (the ticket calls it utils.py; the
// engine moved there from addons/resource/models/utils.py).
// Intervals are [start, stop) pairs: start >= stop is empty and discarded.
// Records are opaque payload, united by mergeRecords (Odoo's recordset |);
// intersection and difference keep the left operand's records.

/** One [start, stop) interval and the records that produced it. */
export type Interval<T, R> = readonly [start: T, stop: T, records: R];

/** Ordering of interval bounds; negative when left sorts before right. */
export type Compare<T> = (left: T, right: T) => number;

export interface IntervalsOptions<T, R> {
  /**
   * Odoo's keep_distinct: adjacent intervals (stop == next start) are kept
   * apart instead of being united. Overlapping intervals are still merged.
   */
  readonly keepDistinct?: boolean;
  /** Ordering of bounds. Defaults to natural order (number, string, bigint, Date). */
  readonly compare?: Compare<T>;
  /**
   * Unites the payload of merged intervals, the analogue of recordset `|`.
   * Defaults to keeping the left payload, since a generic JS value has no
   * union; pass set union (or similar) to reproduce Odoo's record union.
   */
  readonly mergeRecords?: (left: R, right: R) => R;
}

interface Boundary<T, R> {
  readonly value: T;
  readonly kind: 'start' | 'stop' | 'switch';
  readonly records: R;
}

// Exported for the companion helpers in this package; not part of the entry point.
export function compareNatural(left: unknown, right: unknown): number {
  if (left instanceof Date || right instanceof Date) {
    const leftTime = left instanceof Date ? left.getTime() : Number(left);
    const rightTime = right instanceof Date ? right.getTime() : Number(right);
    return leftTime - rightTime;
  }
  if (typeof left === 'string' || typeof right === 'string') {
    const leftString = String(left);
    const rightString = String(right);
    return leftString < rightString ? -1 : leftString > rightString ? 1 : 0;
  }
  if (typeof left === 'bigint' && typeof right === 'bigint') {
    return left < right ? -1 : left > right ? 1 : 0;
  }
  const leftNumber = Number(left);
  const rightNumber = Number(right);
  return leftNumber - rightNumber;
}

function boundaries<T, R>(
  intervals: Iterable<Interval<T, R>>,
  compare: Compare<T>,
): Boundary<T, R>[] {
  const result: Boundary<T, R>[] = [];
  for (const [start, stop, records] of intervals) {
    if (compare(start, stop) < 0) {
      result.push({ value: start, kind: 'start', records });
      result.push({ value: stop, kind: 'stop', records });
    }
  }
  return result;
}

function withOrder<T, R>(items: readonly Boundary<T, R>[]): (Boundary<T, R> & { order: number })[] {
  return items.map((item, order) => ({ ...item, order }));
}

const kindRank: Record<Boundary<never, never>['kind'], number> = { start: 0, stop: 1, switch: 2 };

/** Ordered disjoint intervals; construction normalizes them (see the module comment). */
export class Intervals<T, R = unknown> implements Iterable<Interval<T, R>> {
  private readonly items: Interval<T, R>[];
  /** Odoo's keep_distinct flag, carried by every operation result of the left operand. */
  readonly keepDistinct: boolean;
  private readonly compare: Compare<T>;
  private readonly mergeRecords: (left: R, right: R) => R;

  constructor(intervals: Iterable<Interval<T, R>> = [], options: IntervalsOptions<T, R> = {}) {
    this.items = [];
    this.keepDistinct = options.keepDistinct ?? false;
    this.compare = options.compare ?? ((left, right) => compareNatural(left, right));
    this.mergeRecords = options.mergeRecords ?? ((left) => left);
    this.normalize(intervals);
  }

  private options(): IntervalsOptions<T, R> {
    return {
      keepDistinct: this.keepDistinct,
      compare: this.compare,
      mergeRecords: this.mergeRecords,
    };
  }

  // Intervals.__init__ (intervals.py:44-70): sort the boundaries, opening a
  // span on a start and closing it once the last overlapping interval stops.
  private normalize(intervals: Iterable<Interval<T, R>>): void {
    const input = [...intervals];
    if (input.length === 0) return;

    let sortedBoundaries: (Boundary<T, R> & { order: number })[];
    if (this.keepDistinct) {
      // keep_distinct sorts the intervals first, then the boundaries by value
      // only (stable): at an equal bound an interval's start precedes its stop
      // in the input order.
      const sorted = [...input].sort(
        (left, right) => this.compare(left[0], right[0]) || this.compare(left[1], right[1]),
      );
      sortedBoundaries = withOrder(boundaries(sorted, this.compare)).sort((left, right) =>
        this.compare(left.value, right.value),
      );
    } else {
      sortedBoundaries = withOrder(boundaries(input, this.compare)).sort((left, right) => {
        const byValue = this.compare(left.value, right.value);
        if (byValue !== 0) return byValue;
        const byKind = kindRank[left.kind] - kindRank[right.kind];
        return byKind !== 0 ? byKind : left.order - right.order;
      });
    }

    const starts: T[] = [];
    let records: R | undefined;
    let hasRecords = false;
    for (const boundary of sortedBoundaries) {
      if (boundary.kind === 'start') {
        starts.push(boundary.value);
        if (!hasRecords) {
          records = boundary.records;
          hasRecords = true;
        } else {
          records = this.mergeRecords(records as R, boundary.records);
        }
      } else {
        const start = starts.pop();
        if (start === undefined || !hasRecords) throw new Error('unbalanced interval boundary');
        if (starts.length === 0) {
          this.items.push([start, boundary.value, records as R]);
          records = undefined;
          hasRecords = false;
        }
      }
    }
  }

  [Symbol.iterator](): Iterator<Interval<T, R>> {
    return this.items[Symbol.iterator]();
  }

  /** Odoo's `len(intervals)`. */
  get length(): number {
    return this.items.length;
  }

  /** Odoo's truth value: an empty collection is false. */
  get isEmpty(): boolean {
    return this.items.length === 0;
  }

  /** Odoo's `reversed(intervals)`. */
  reversed(): IterableIterator<Interval<T, R>> {
    return [...this.items].reverse()[Symbol.iterator]();
  }

  /** Odoo's `intervals | other`: unite the two collections. */
  union(other: Intervals<T, R> | Iterable<Interval<T, R>>): Intervals<T, R> {
    const otherItems = other instanceof Intervals ? [...other] : [...other];
    return new Intervals([...this.items, ...otherItems], this.options());
  }

  /** Odoo's `intervals & other`: the parts covered by both, with self's records. */
  intersection(other: Intervals<T, R> | Iterable<Interval<T, R>>): Intervals<T, R> {
    return this.merge(other, false);
  }

  /** Odoo's `intervals - other`: the parts of self not covered by other, with self's records. */
  difference(other: Intervals<T, R> | Iterable<Interval<T, R>>): Intervals<T, R> {
    return this.merge(other, true);
  }

  // Intervals._merge (intervals.py:98-127).
  private merge(
    other: Intervals<T, R> | Iterable<Interval<T, R>>,
    difference: boolean,
  ): Intervals<T, R> {
    const result = new Intervals<T, R>([], this.options());
    // Odoo re-wraps the other operand with the left keep_distinct flag:
    // Intervals(other, keep_distinct=self._keep_distinct).
    const otherIntervals = new Intervals(other, this.options());

    const selfBounds = withOrder(
      boundaries(this.items, this.compare).map((boundary) => ({
        ...boundary,
        kind: boundary.kind === 'start' ? ('start' as const) : ('stop' as const),
      })),
    );
    const otherBounds = withOrder(
      boundaries(otherIntervals.items, this.compare).map((boundary) => ({
        ...boundary,
        kind: 'switch' as const,
      })),
    );
    const combined = [...selfBounds, ...otherBounds];
    if (this.keepDistinct) {
      combined.sort((left, right) => this.compare(left.value, right.value));
    } else {
      // Python tuple order: value, then the flag strings 'start' < 'stop' < 'switch'.
      combined.sort((left, right) => {
        const byValue = this.compare(left.value, right.value);
        if (byValue !== 0) return byValue;
        const byKind = kindRank[left.kind] - kindRank[right.kind];
        return byKind !== 0 ? byKind : left.order - right.order;
      });
    }

    let start: T | undefined;
    let startRecords: R | undefined;
    let enabled = difference;
    for (const boundary of combined) {
      if (boundary.kind === 'start') {
        start = boundary.value;
        startRecords = boundary.records;
      } else if (boundary.kind === 'stop') {
        if (enabled && start !== undefined && this.compare(start, boundary.value) < 0) {
          result.items.push([start, boundary.value, startRecords as R]);
        }
        start = undefined;
      } else {
        if (!enabled && start !== undefined) start = boundary.value;
        if (enabled && start !== undefined && this.compare(start, boundary.value) < 0) {
          result.items.push([start, boundary.value, startRecords as R]);
        }
        enabled = !enabled;
      }
    }
    return result;
  }

  /**
   * Odoo's `Intervals.overlapping_with` (intervals.py:129-170): the whole
   * intervals of self that overlap any interval of other. Intervals that only
   * touch do not overlap. The result never uses keepDistinct.
   */
  overlappingWith(other: Intervals<T, R>): Intervals<T, R> {
    const result = new Intervals<T, R>([], { ...this.options(), keepDistinct: false });
    const selfBounds = withOrder(
      boundaries(this.items, this.compare).map((boundary) => ({
        ...boundary,
        kind: boundary.kind === 'start' ? ('start' as const) : ('stop' as const),
      })),
    );
    const otherBounds = withOrder(
      boundaries(other.items, this.compare).map((boundary) => ({
        ...boundary,
        kind: 'switch' as const,
      })),
    );
    // Touching does not overlap: a stop or switch at t is applied before a
    // start at t.
    const overlapRank = (kind: Boundary<T, R>['kind']): number => (kind === 'start' ? 1 : 0);
    const combined = [...selfBounds, ...otherBounds].map((boundary, order) => ({
      ...boundary,
      order,
    }));
    combined.sort((left, right) => {
      const byValue = this.compare(left.value, right.value);
      if (byValue !== 0) return byValue;
      const byKind = overlapRank(left.kind) - overlapRank(right.kind);
      return byKind !== 0 ? byKind : left.order - right.order;
    });

    let current: { start: T; records: R } | undefined;
    let overlapped = false;
    let activeOther = false;
    for (const boundary of combined) {
      if (boundary.kind === 'start') {
        current = { start: boundary.value, records: boundary.records };
        overlapped = activeOther;
      } else if (boundary.kind === 'stop') {
        if (overlapped && current)
          result.items.push([current.start, boundary.value, current.records]);
        current = undefined;
      } else {
        activeOther = !activeOther;
        if (activeOther && current) overlapped = true;
      }
    }
    return result;
  }
}
