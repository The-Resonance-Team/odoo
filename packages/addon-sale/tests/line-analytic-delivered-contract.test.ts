import { expect, test } from 'bun:test';
import type { UnitOfMeasure } from '@odoo/addon-uom';
import {
  computeSaleLineAnalyticDeliveredQty as compute,
  type SaleLineAnalyticDeliveredInput as Input,
  type SaleLineAnalyticGroup as Group,
} from '../index';

type Equal<Left, Right> =
  (<Value>() => Value extends Left ? 1 : 2) extends <Value>() => Value extends Right ? 1 : 2
    ? true
    : false;
const exactGroup: Equal<
  Group,
  {
    readonly lineId: bigint;
    readonly sourceUom: UnitOfMeasure | null;
    readonly lineUom: UnitOfMeasure | null;
    readonly unitAmountSum: number;
    readonly moveLineCountDistinct: number;
    readonly count: number;
  }
> = true;
const exactInput: Equal<
  Input,
  {
    readonly groups: readonly Group[];
    readonly digits: number;
  }
> = true;
const exactReturn: Equal<ReturnType<typeof compute>, ReadonlyMap<bigint, number>> = true;
const unit = Object.freeze({ id: 9007199254741011n, factor: 1 });
const dozen = Object.freeze({ id: 9007199254741012n, factor: 12 });
const base: Group = Object.freeze({
  lineId: 9007199254740993n,
  sourceUom: unit,
  lineUom: unit,
  unitAmountSum: 1,
  moveLineCountDistinct: 0,
  count: 1,
});
function caught(input: Input): unknown {
  try {
    compute(input);
  } catch (error) {
    return error;
  }
  return 'not thrown';
}

test('public required readonly shapes and exact output type', () => {
  expect(exactGroup).toBe(true);
  expect(exactInput).toBe(true);
  expect(exactReturn).toBe(true);
});

test('empty groups do not evaluate digits and return fresh empty maps', () => {
  const input = Object.freeze({
    groups: Object.freeze([]),
    get digits(): never {
      throw new Error('unused digits');
    },
  });
  const first = compute(input);
  expect([...first]).toEqual([]);
  expect([...compute(input)]).toEqual([]);
  expect(compute(input)).not.toBe(first);
});

test('null source skips unrelated row properties, digits and key insertion', () => {
  const group: Group = Object.freeze({
    sourceUom: null,
    get lineId(): never {
      throw new Error('unused line');
    },
    get lineUom(): never {
      throw new Error('unused target');
    },
    get unitAmountSum(): never {
      throw new Error('unused sum');
    },
    get moveLineCountDistinct(): never {
      throw new Error('unused distinct');
    },
    get count(): never {
      throw new Error('unused count');
    },
  });
  const input = Object.freeze({
    groups: Object.freeze([group]),
    get digits(): never {
      throw new Error('unused digits');
    },
  });
  expect([...compute(input)]).toEqual([]);
  expect([...compute(input)]).toEqual([]);
});

for (const property of ['sourceUom', 'factor'] as const) {
  test('evaluated ' + property + ' Error identity is unchanged', () => {
    const error = new Error(property);
    const source: UnitOfMeasure = Object.freeze({
      id: dozen.id,
      get factor(): never {
        throw error;
      },
    });
    const group: Group =
      property === 'sourceUom'
        ? {
            ...base,
            get sourceUom(): never {
              throw error;
            },
          }
        : { ...base, sourceUom: source };
    const input = Object.freeze({ groups: Object.freeze([Object.freeze(group)]), digits: 2 });
    expect(caught(input)).toBe(error);
    expect(caught(input)).toBe(error);
  });
}
