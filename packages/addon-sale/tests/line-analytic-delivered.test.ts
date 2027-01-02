import { expect, test } from 'bun:test';
import type { UnitOfMeasure } from '@odoo/addon-uom';
import {
  computeSaleLineAnalyticDeliveredQty as compute,
  type SaleLineAnalyticDeliveredInput as Input,
  type SaleLineAnalyticGroup as Group,
} from '../index';

const lineId = 9007199254740993n;
const unit = Object.freeze({ id: 9007199254741011n, factor: 1 });
const dozen = Object.freeze({ id: 9007199254741012n, factor: 12 });
const eighth = Object.freeze({ id: 9007199254741013n, factor: 0.125 });
const tiny = Object.freeze({ id: 9007199254741014n, factor: 1e-150 });
const base: Group = Object.freeze({
  lineId,
  sourceUom: unit,
  lineUom: unit,
  unitAmountSum: 1,
  moveLineCountDistinct: 0,
  count: 1,
});
function frozen(groups: readonly Group[], digits = 2): Input {
  for (const group of groups) {
    if (group.sourceUom !== null) Object.freeze(group.sourceUom);
    if (group.lineUom !== null) Object.freeze(group.lineUom);
    Object.freeze(group);
  }
  return Object.freeze({ groups: Object.freeze(groups), digits });
}
// Literal outputs from the sealed Wave 124 cases.json / expected.json.
// Actual pinned sale and UoM bodies plus float_utils.py produced these values.
type Row = readonly [
  string,
  UnitOfMeasure,
  UnitOfMeasure | null,
  number,
  number,
  number,
  number,
  number,
];
const rows: readonly Row[] = [
  ['matrix-497', unit, unit, -0.005, 2, 3, 6, -0.005],
  ['matrix-800', dozen, null, -0, 1, 2, 6, 0],
  ['matrix-894', dozen, unit, 2.675, 0, 1, 0, 32],
  ['matrix-895', dozen, unit, 2.675, 1, 1, 2, 32.1],
  ['matrix-896', dozen, unit, 2.675, 1, 2, 6, 16.05],
  ['matrix-897', dozen, unit, 2.675, 1, 7, 0, 5],
  ['matrix-898', dozen, unit, 2.675, 0, 3, 2, 32.1],
  ['matrix-899', dozen, unit, 2.675, 2, 3, 6, 32.1],
  ['matrix-901', dozen, unit, -2.675, 1, 1, 2, -32.1],
  ['matrix-1002', dozen, eighth, 1, 0, 1, 0, 96],
  ['matrix-1204', eighth, null, 1, 0, 3, 2, 0.125],
  ['matrix-1305', eighth, unit, 0.004, 1, 7, 0, 0],
  ['matrix-1406', eighth, eighth, -1, 1, 2, 6, -0.5],
  ['matrix-1507', eighth, tiny, 1e-150, 1, 1, 2, 0.13],
  ['raw-2388', unit, null, Number.MIN_VALUE, 0, 1, 2, Number.MIN_VALUE],
  ['raw-2389', unit, unit, Number.MIN_VALUE, 0, 1, 2, 0],
  ['raw-2376', unit, null, NaN, 0, 1, 2, NaN],
  ['raw-2379', unit, null, Infinity, 0, 1, 2, Infinity],
  ['raw-2382', unit, null, -Infinity, 0, 1, 2, -Infinity],
  ['digits-underflow', unit, unit, 2.675, 0, 1, 324, 0],
];
for (const [
  name,
  sourceUom,
  lineUom,
  unitAmountSum,
  moveLineCountDistinct,
  count,
  digits,
  expected,
] of rows) {
  test(name + ': frozen repeated source result and independent maps', () => {
    const input = frozen(
      [{ lineId, sourceUom, lineUom, unitAmountSum, moveLineCountDistinct, count }],
      digits,
    );
    const before = { ...input.groups[0] };
    const first = compute(input);
    expect([...first.keys()]).toEqual([lineId]);
    expect(first.get(lineId)).toBe(expected);
    const second = compute(input);
    expect(second).not.toBe(first);
    expect(second.get(lineId)).toBe(expected);
    expect(first.get(lineId)).toBe(expected);
    expect(input.groups[0]).toEqual(before);
    expect(Object.isFrozen(input)).toBe(true);
    expect(Object.isFrozen(input.groups)).toBe(true);
    expect(Object.isFrozen(input.groups[0])).toBe(true);
  });
}

test('first-retained-order: skipped keys absent, exact bigints, repeated keys', () => {
  const largeId = 9223372036854775807n;
  const input = frozen([
    { ...base, lineId: 12n, sourceUom: null, unitAmountSum: 3 },
    { ...base, lineId: largeId, lineUom: null, unitAmountSum: 2 },
    { ...base, sourceUom: dozen, moveLineCountDistinct: 1, count: 2 },
    { ...base, lineId: largeId, lineUom: null, unitAmountSum: -4 },
  ]);
  const expected = [
    [largeId, -2],
    [lineId, 6],
  ];
  const prior = compute(input);
  expect([...prior]).toEqual(expected);
  expect(prior.has(12n)).toBe(false);
  expect(prior.has(9007199254740992n)).toBe(false);
  expect([...compute(input)]).toEqual(expected);
  expect([...prior]).toEqual(expected);
});

test('round-before-sum: per-row HALF-UP, no final rounding', () => {
  const input = frozen([0.005, 0.005, -0.004].map((unitAmountSum) => ({ ...base, unitAmountSum })));
  expect([...compute(input)]).toEqual([[lineId, 0.02]]);
});

for (const [name, amounts, expected] of [
  ['sequential-cancellation', [1e16, 1, -1e16], 0],
  ['sequential-cancellation-reordered', [1e16, -1e16, 1], 1],
] as const) {
  test(name + ': ordinary ordered addition, not compensated summation', () => {
    const input = frozen(
      amounts.map((unitAmountSum) => ({ ...base, lineUom: null, unitAmountSum })),
    );
    expect(compute(input).get(lineId)).toBe(expected);
  });
}

test('skip-between retains cancellation and positive zero', () => {
  const input = frozen([
    { ...base, unitAmountSum: 0.5 },
    { ...base, sourceUom: null, unitAmountSum: -Infinity },
    { ...base, unitAmountSum: -0.5 },
  ]);
  expect(compute(input).get(lineId)).toBe(0);
});

test('zero-shortcuts-target-factor preserves positive-zero initial accumulation', () => {
  const input = frozen([{ ...base, lineUom: { id: 19n, factor: 0 }, unitAmountSum: -0 }]);
  expect(compute(input).get(lineId)).toBe(0);
});

// Error classes differ at the existing primitive boundary; no new translation.
for (const [name, amount, target, message] of [
  ['raw-2377', NaN, unit, 'cannot convert float NaN to integer'],
  ['raw-2380', Infinity, unit, 'cannot convert float infinity to integer'],
  ['raw-2383', -Infinity, unit, 'cannot convert float infinity to integer'],
  ['raw-2386', Number.MAX_VALUE, unit, 'cannot convert float infinity to integer'],
  [
    'zero-target-factor-error',
    1,
    { id: 19n, factor: 0 },
    'float division by zero: to factor is zero',
  ],
] as const) {
  test(name + ': existing primitive error', () => {
    const input = frozen([{ ...base, unitAmountSum: amount, lineUom: target }]);
    expect(() => compute(input)).toThrow(message);
  });
}
