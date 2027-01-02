import { expect, test } from 'bun:test';
import {
  prepareSaleLineDeliveredQty as prepare,
  computeSaleLineQtyDelivered as current,
  computeSaleLineQtyDeliveredAtDate as historical,
  type SaleDeliveredLine as Line,
  type SaleDeliveredInput as Input,
} from '../index';
import { line, readonlyMap } from './line-delivered.test';

// These are approved normalized lazy/Error probes, not live ORM descriptor traces.
const sentinel = new Error('evaluated identity');
const bomb: PropertyDescriptor = {
  get(): never {
    throw sentinel;
  },
  enumerable: true,
};
function probe(descriptors: PropertyDescriptorMap): Line {
  return Object.freeze(Object.defineProperties({ ...line() }, descriptors));
}
function caught(work: () => unknown): unknown {
  try {
    work();
  } catch (error) {
    return error;
  }
  return 'not thrown';
}
function facts(row: Line): Input {
  return Object.freeze({ lines: Object.freeze([row]), analyticQtyById: readonlyMap([[1n, -0]]) });
}

test('analytic bypasses predicate, saved ID bypasses origin, preparation skips current', () => {
  const row = probe({
    qtyDeliveredMethod: { value: 'analytic' },
    isExpense: bomb,
    reinvoicePolicy: bomb,
    originId: bomb,
    qtyDelivered: bomb,
  });
  expect(Object.is(prepare(facts(row)).get(row), -0)).toBe(true);
});

test('expense skips policy, second method, IDs and current', () => {
  let reads = 0;
  const row = probe({
    qtyDeliveredMethod: {
      get() {
        reads++;
        if (reads > 1) throw sentinel;
        return 'extension';
      },
    },
    isExpense: { value: true },
    reinvoicePolicy: bomb,
    id: bomb,
    originId: bomb,
    qtyDelivered: bomb,
  });
  expect(prepare(facts(row)).size).toBe(0);
  expect(reads).toBe(1);
});

test('literal no skips second method and IDs', () => {
  let reads = 0;
  const row = probe({
    qtyDeliveredMethod: {
      get() {
        reads++;
        if (reads > 1) throw sentinel;
        return 'extension';
      },
    },
    id: bomb,
    originId: bomb,
    qtyDelivered: bomb,
  });
  expect(prepare(facts(row)).size).toBe(0);
  expect(reads).toBe(1);
});

test('eligible predicate evaluates method a second time without memoizing it', () => {
  let reads = 0;
  const row = probe({
    qtyDeliveredMethod: {
      get() {
        reads++;
        return reads === 1 ? 'extension' : 'manual';
      },
    },
    reinvoicePolicy: { value: false },
    id: bomb,
  });
  expect(prepare(facts(row)).size).toBe(0);
  expect(reads).toBe(2);
});

test('all filtering completes before one source-map read, then lazy IDs', () => {
  const trace: string[] = [];
  const rows = [1n, 2n].map((id) =>
    probe({
      qtyDeliveredMethod: {
        get() {
          trace.push('method' + id);
          return 'analytic';
        },
      },
      id: {
        get() {
          trace.push('id' + id);
          return id === 1n ? id : false;
        },
      },
      originId: {
        get() {
          trace.push('origin' + id);
          return id;
        },
      },
    }),
  );
  const source = readonlyMap([
    [1n, 3],
    [2n, 5],
  ]);
  const input = Object.freeze({
    lines: Object.freeze(rows),
    get analyticQtyById() {
      trace.push('map');
      return source;
    },
  });
  expect([...prepare(input).values()]).toEqual([3, 5]);
  expect(trace).toEqual(['method1', 'method2', 'map', 'id1', 'id2', 'origin2']);
});

test('empty and fully excluded preparation still obtain the source exactly once', () => {
  for (const rows of [[], [line()]]) {
    let reads = 0;
    const input = Object.freeze({
      lines: Object.freeze(rows),
      get analyticQtyById() {
        reads++;
        return readonlyMap();
      },
    });
    expect(prepare(input).size).toBe(0);
    expect(reads).toBe(1);
  }
});

test('nonpast reads isPast first, skips every preparation fact, preserves negative zero', () => {
  const trace: string[] = [];
  const row = probe({
    qtyDeliveredMethod: bomb,
    isExpense: bomb,
    reinvoicePolicy: bomb,
    id: bomb,
    originId: bomb,
    qtyDelivered: { value: -0 },
  });
  const input = Object.freeze({
    get isPast() {
      trace.push('past');
      return false;
    },
    get lines() {
      trace.push('lines');
      return Object.freeze([row]);
    },
    get analyticQtyById(): never {
      throw sentinel;
    },
  });
  const result = historical(input);
  expect(trace).toEqual(['past', 'lines']);
  expect(result.prepared).toBeNull();
  expect(Object.is(result.assignments.get(row), -0)).toBe(true);
  expect(
    historical(Object.freeze(Object.create(input, { lines: { value: Object.freeze([]) } })))
      .prepared,
  ).toBeNull();
});

test('past never reads current quantity, including excluded rows', () => {
  const row = probe({ qtyDelivered: bomb });
  const selected = probe({ qtyDeliveredMethod: { value: 'analytic' }, qtyDelivered: bomb });
  const result = historical(
    Object.freeze({
      lines: Object.freeze([row, selected]),
      analyticQtyById: readonlyMap([[1n, -0]]),
      isPast: true,
    }),
  );
  expect(Object.is(result.assignments.get(row), 0)).toBe(true);
  expect(Object.is(result.assignments.get(selected), -0)).toBe(true);
});

for (const property of [
  'qtyDeliveredMethod',
  'isExpense',
  'reinvoicePolicy',
  'id',
  'originId',
] as const) {
  test('evaluated ' + property + ' preserves Error identity', () => {
    const row = probe({
      qtyDeliveredMethod: { value: 'extension' },
      reinvoicePolicy: { value: 'cost' },
      id: { value: false },
      [property]: bomb,
    });
    expect(caught(() => prepare(facts(row)))).toBe(sentinel);
  });
}

test('evaluated second method read preserves Error identity', () => {
  let reads = 0;
  const row = probe({
    reinvoicePolicy: { value: false },
    qtyDeliveredMethod: {
      get() {
        if (++reads === 2) throw sentinel;
        return 'extension';
      },
    },
  });
  expect(caught(() => prepare(facts(row)))).toBe(sentinel);
});

test('current and nonpast quantity errors propagate; isPast is evaluated before lines', () => {
  const input = facts(probe({ qtyDelivered: bomb }));
  expect(caught(() => current(input))).toBe(sentinel);
  expect(caught(() => historical({ ...input, isPast: false }))).toBe(sentinel);
  expect(
    caught(() =>
      historical({
        get isPast(): never {
          throw sentinel;
        },
        get lines(): never {
          throw new Error('later');
        },
        analyticQtyById: readonlyMap(),
      }),
    ),
  ).toBe(sentinel);
});

test('empty prepare/current/past source errors propagate; empty nonpast skips source', () => {
  const input = Object.freeze({
    lines: Object.freeze([]),
    get analyticQtyById(): never {
      throw sentinel;
    },
  });
  expect(caught(() => prepare(input))).toBe(sentinel);
  expect(caught(() => current(input))).toBe(sentinel);
  expect(
    caught(() => historical(Object.freeze(Object.create(input, { isPast: { value: true } })))),
  ).toBe(sentinel);
  const now = Object.freeze(Object.create(input, { isPast: { value: false } }));
  expect(historical(now).prepared).toBeNull();
});

test('filter Error wins over a later source-map Error', () => {
  const row = probe({ qtyDeliveredMethod: bomb });
  expect(
    caught(() =>
      prepare({
        lines: [row],
        get analyticQtyById(): never {
          throw new Error('later mapping error');
        },
      }),
    ),
  ).toBe(sentinel);
});
