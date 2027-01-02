import { expect, test } from 'bun:test';
import {
  prepareSaleLineDeliveredQty as prepare,
  computeSaleLineQtyDelivered as current,
  computeSaleLineQtyDeliveredAtDate as historical,
  type SaleDeliveredLine as Line,
  type SaleDeliveredInput as Input,
  type SaleDeliveredAtDateInput as AtDate,
  type SaleDeliveredState as State,
} from '../index';

type Equal<L, R> =
  (<T>() => T extends L ? 1 : 2) extends <T>() => T extends R ? 1 : 2 ? true : false;
const exactLine: Equal<
  Line,
  {
    readonly id: bigint | false;
    readonly originId: bigint | false;
    readonly qtyDeliveredMethod: string | false;
    readonly isExpense: boolean;
    readonly reinvoicePolicy: string | false;
    readonly qtyDelivered: number;
  }
> = true;
const exactInput: Equal<
  Input,
  {
    readonly lines: readonly Line[];
    readonly analyticQtyById: ReadonlyMap<bigint | false, number>;
  }
> = true;
const exactDate: Equal<
  AtDate,
  {
    readonly lines: readonly Line[];
    readonly analyticQtyById: ReadonlyMap<bigint | false, number>;
    readonly isPast: boolean;
  }
> = true;
const exactState: Equal<
  State,
  {
    readonly prepared: ReadonlyMap<Line, number> | null;
    readonly assignments: ReadonlyMap<Line, number>;
  }
> = true;
const exactPrepare: Equal<typeof prepare, (input: Input) => ReadonlyMap<Line, number>> = true;
const exactCurrent: Equal<typeof current, (input: Input) => State> = true;
const exactHistorical: Equal<typeof historical, (input: AtDate) => State> = true;

export function line(overrides: Partial<Line> = {}): Line {
  return Object.freeze({
    id: 1n,
    originId: false,
    qtyDeliveredMethod: 'manual',
    isExpense: false,
    reinvoicePolicy: 'no',
    qtyDelivered: 7,
    ...overrides,
  });
}
export function readonlyMap(
  entries: readonly (readonly [bigint | false, number])[] = [],
): ReadonlyMap<bigint | false, number> {
  const source = new Map(entries);
  const view: ReadonlyMap<bigint | false, number> = Object.freeze({
    get size() {
      return source.size;
    },
    get: (key: bigint | false) => source.get(key),
    has: (key: bigint | false) => source.has(key),
    entries: () => source.entries(),
    keys: () => source.keys(),
    values: () => source.values(),
    [Symbol.iterator]: () => source[Symbol.iterator](),
    forEach: (
      callback: (
        value: number,
        key: bigint | false,
        map: ReadonlyMap<bigint | false, number>,
      ) => void,
      thisArg?: unknown,
    ) => {
      for (const [key, value] of source) callback.call(thisArg, value, key, view);
    },
  });
  return view;
}
function input(lines: readonly Line[], source = readonlyMap()): Input {
  return Object.freeze({ lines: Object.freeze([...lines]), analyticQtyById: source });
}

test('exact required readonly public shapes and signatures', () => {
  expect([
    exactLine,
    exactInput,
    exactDate,
    exactState,
    exactPrepare,
    exactCurrent,
    exactHistorical,
  ]).toEqual([true, true, true, true, true, true, true]);
});

// Source selection: sale_order_line.py:1183-1193,2374-2380. No product gate.
for (const method of ['analytic', 'manual', 'extension', '', false] as const) {
  for (const isExpense of [false, true]) {
    for (const policy of ['no', 'cost', '', false] as const) {
      test('selection ' + String(method) + '/' + isExpense + '/' + String(policy), () => {
        const row = line({ qtyDeliveredMethod: method, isExpense, reinvoicePolicy: policy });
        const selected =
          method === 'analytic' || (!isExpense && policy !== 'no' && method !== 'manual');
        const result = prepare(input([row], readonlyMap([[1n, 12]])));
        expect([...result]).toEqual(selected ? [[row, 12]] : []);
        expect(result.has(row)).toBe(selected);
      });
    }
  }
}

for (const value of [0, -0, NaN, -5, 2.5, Infinity, -Infinity]) {
  test('present numeric source value ' + String(value) + ' stays exact', () => {
    const row = line({ qtyDeliveredMethod: 'analytic', qtyDelivered: value });
    const facts = input([row], readonlyMap([[1n, value]]));
    expect(Object.is(prepare(facts).get(row), value)).toBe(true);
    expect(Object.is(current(facts).assignments.get(row), value)).toBe(true);
    expect(Object.is(historical({ ...facts, isPast: true }).assignments.get(row), value)).toBe(
      true,
    );
  });
  test('Python current truthiness ' + String(value) + ' and default membership', () => {
    const row = line({ qtyDelivered: value });
    const state = current(input([row]));
    expect(state.assignments.has(row)).toBe(value === 0);
    expect(state.prepared?.has(row)).toBe(value === 0);
    if (value === 0) expect(Object.is(state.assignments.get(row), 0)).toBe(true);
  });
}

test('selected missing is positive zero; assignment of unchanged values is observable', () => {
  const row = line({ qtyDeliveredMethod: 'analytic', qtyDelivered: 0 });
  const source = readonlyMap();
  const state = current(input([row], source));
  expect(state.assignments.has(row)).toBe(true);
  expect(Object.is(state.prepared?.get(row), 0)).toBe(true);
  expect(Object.is(state.assignments.get(row), 0)).toBe(true);
  expect(source.size).toBe(0);
});

test('canonical keys separate saved/origin collisions, false IDs and large bigints', () => {
  const id = 9007199254740993n;
  const rows = Object.freeze([
    line({ id, qtyDeliveredMethod: 'analytic' }),
    line({ id: false, originId: id, qtyDeliveredMethod: 'analytic' }),
    line({ id: false, qtyDeliveredMethod: 'analytic' }),
    line({ id: false, qtyDeliveredMethod: 'analytic' }),
    line({ id: id + 1n, qtyDeliveredMethod: 'analytic' }),
  ]);
  // Explicit false-key injection and nonfinite values are normalized probes, not SQL/storage claims.
  const source = readonlyMap([
    [id, -0],
    [false, NaN],
    [id + 1n, 23],
  ]);
  for (const order of [rows, [...rows].reverse()]) {
    const result = prepare(input(order, source));
    expect([...result.keys()]).toEqual(order);
    for (const row of order) expect([...result.keys()].includes(row)).toBe(true);
    expect(result.size).toBe(5);
    expect(Object.is(result.get(rows[0]), -0)).toBe(true);
    expect(Object.is(result.get(rows[1]), -0)).toBe(true);
    expect(Object.is(result.get(rows[2]), NaN)).toBe(true);
    expect(Object.is(result.get(rows[3]), NaN)).toBe(true);
    expect(result.get(rows[4])).toBe(23);
  }
});

test('prepared selection order precedes inserted defaults; assignments follow traversal', () => {
  const zero = line({ qtyDelivered: -0 });
  const selected = line({ qtyDeliveredMethod: 'analytic', qtyDelivered: 4 });
  const retained = line({ qtyDelivered: NaN });
  const facts = input([zero, selected, retained], readonlyMap([[1n, 4]]));
  const state = current(facts);
  expect([...state.prepared!.keys()]).toEqual([selected, zero]);
  expect([...state.assignments.keys()]).toEqual([zero, selected]);
  expect(state.assignments.get(selected)).toBe(4);
  expect(state.assignments.has(retained)).toBe(false);
  const past = historical(Object.freeze({ ...facts, isPast: true }));
  expect([...past.prepared!.keys()]).toEqual([selected, zero, retained]);
  expect([...past.assignments.keys()]).toEqual(facts.lines);
  expect(Object.is(past.assignments.get(retained), 0)).toBe(true);
  const now = historical(Object.freeze({ ...facts, isPast: false }));
  expect(now.prepared).toBeNull();
  expect([...now.assignments.keys()]).toEqual(facts.lines);
  expect(Object.is(now.assignments.get(zero), -0)).toBe(true);
  expect(Object.is(now.assignments.get(retained), NaN)).toBe(true);
});

test('same frozen wrappers yield fresh maps and stable prior results without mutating facts', () => {
  const row = line({ qtyDeliveredMethod: 'analytic' });
  const facts = input([row], readonlyMap([[1n, -0]]));
  for (const isPast of [false, true]) {
    const wrapper = Object.freeze({ ...facts, isPast });
    const first = historical(wrapper);
    const later = historical(wrapper);
    expect(first.assignments).not.toBe(later.assignments);
    if (isPast) expect(first.prepared).not.toBe(later.prepared);
    expect(Object.is(first.assignments.get(row), isPast ? -0 : 7)).toBe(true);
  }
  const prepared = prepare(facts);
  const state = current(facts);
  expect(prepare(facts)).not.toBe(prepared);
  expect(current(facts).prepared).not.toBe(state.prepared);
  expect(current(facts).assignments).not.toBe(state.assignments);
  expect(Object.is(prepared.get(row), -0)).toBe(true);
  expect(Object.is(state.assignments.get(row), -0)).toBe(true);
  expect([...facts.analyticQtyById]).toEqual([[1n, -0]]);
  expect(row.qtyDelivered).toBe(7);
});

test('empty operations preserve preparation absence and fresh result ownership', () => {
  const facts = input([]);
  expect([...prepare(facts)]).toEqual([]);
  expect([...current(facts).prepared!]).toEqual([]);
  expect(historical({ ...facts, isPast: false }).prepared).toBeNull();
  expect([...historical({ ...facts, isPast: true }).prepared!]).toEqual([]);
});
