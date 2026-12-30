import { describe, expect, test } from 'bun:test';

import {
  analyticLine,
  lineMethods,
  removals,
  saveLines,
} from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

const cases = lineMethods.flatMap((method) =>
  removals.map((command) => [method, command] as const),
);
const failures: readonly [string, Record<string, unknown>, Record<string, unknown>][] = [
  ['absent flag', {}, {}],
  ['false flag', {}, { from_services_and_material: false }],
  ['empty list flag', {}, { from_services_and_material: [] }],
  ['empty dict flag', {}, { from_services_and_material: {} }],
  ['nonzero ordered quantity', { productUomQty: 1 }, { from_services_and_material: true }],
  ['no analytics', { accountAnalyticLineSales: [] }, { from_services_and_material: true }],
  [
    'multiple analytics',
    { accountAnalyticLineSales: [analyticLine(2), analyticLine(2)] },
    { from_services_and_material: true },
  ],
  ['different delivered quantity', { qtyDelivered: 3 }, { from_services_and_material: true }],
];

describe('sales analytic deletion exception uses exact executable source predicate', () => {
  test.each(cases)(
    '%s allows exact analytic exception for %j without expense policy',
    async (method, command) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [
          lineRow(11n, 10n, {
            productUomQty: 0,
            qtyDelivered: 2,
            accountAnalyticLineSales: [analyticLine(2)],
            isExpense: false,
            saleOrderLineInvoices: [{ invoiceLineId: 55n }],
          }),
        ],
      });
      await saveLines(prisma, [command], method, [10], {}, { from_services_and_material: true });
      expect(state.saleOrderLine).toEqual([]);
    },
  );

  test.each(
    cases.flatMap(([method, command]) =>
      failures.map(
        ([label, values, context]) => [method, command, label, values, context] as const,
      ),
    ),
  )('%s %j refuses exception with %s', async (method, command, _label, values, context) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [
        lineRow(11n, 10n, {
          productUomQty: 0,
          qtyDelivered: 2,
          accountAnalyticLineSales: [analyticLine(2)],
          ...values,
        }),
      ],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [command], method, [10], { note: 'ROLLBACK' }, context),
    ).rejects.toThrow('Once a sales order is confirmed');
    expect(state).toEqual(before);
  });

  test.each([null, false, 0, '0'])(
    'Float false/null zero %s compares to zero without epsilon',
    async (value) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [
          lineRow(11n, 10n, {
            productUomQty: 0,
            qtyDelivered: value,
            accountAnalyticLineSales: [analyticLine(value)],
          }),
        ],
      });
      await saveLines(
        prisma,
        [[2, 11, 0]],
        'web_save',
        [10],
        {},
        { from_services_and_material: 'yes' },
      );
      expect(state.saleOrderLine).toEqual([]);
    },
  );

  test('small unequal floats are not rounded into equality', async () => {
    const { prisma } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [
        lineRow(11n, 10n, {
          productUomQty: 0,
          qtyDelivered: 2,
          accountAnalyticLineSales: [analyticLine(2.000000001)],
        }),
      ],
    });
    await expect(
      saveLines(prisma, [[2, 11, 0]], 'write', [10], {}, { from_services_and_material: true }),
    ).rejects.toThrow('Once a sales order is confirmed');
  });

  test.each(lineMethods)('%s sees earlier ordered quantity update to zero', async (method) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [
        lineRow(11n, 10n, { qtyDelivered: 2, accountAnalyticLineSales: [analyticLine(2)] }),
      ],
    });
    await saveLines(
      prisma,
      [
        [1, 11, { product_uom_qty: 0 }],
        [2, 11, 0],
      ],
      method,
      [10],
      {},
      { from_services_and_material: true },
    );
    expect(state.saleOrderLine).toEqual([]);
  });

  test.each([1, 'false', [1], { enabled: true }])(
    'Python-truthy JSON flag %j enables the exception',
    async (flag) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [
          lineRow(11n, 10n, {
            productUomQty: 0,
            qtyDelivered: '2',
            accountAnalyticLineSales: [analyticLine(2)],
          }),
        ],
      });
      await saveLines(
        prisma,
        [[2, 11, 0]],
        'write',
        [10],
        {},
        { from_services_and_material: flag },
      );
      expect(state.saleOrderLine).toEqual([]);
    },
  );

  test.each([
    { productUomQty: undefined },
    { productUomQty: NaN },
    { productUomQty: '' },
    { qtyDelivered: Infinity },
    { qtyDelivered: undefined },
    { accountAnalyticLineSales: undefined },
    { accountAnalyticLineSales: [{ accountAnalyticLine: null }] },
    { accountAnalyticLineSales: [analyticLine(NaN)] },
    { isDownpayment: undefined },
    { saleOrderLineInvoices: undefined },
  ])(
    'corrupt stored analytic inputs %j fail closed, not a source parity claim',
    async (overrides) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, state: 'sale' })],
        saleOrderLine: [
          lineRow(11n, 20n, {
            productUomQty: 0,
            qtyDelivered: 2,
            accountAnalyticLineSales: [analyticLine(2)],
            ...overrides,
          }),
        ],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [[2, 11, 0]], 'web_save', [10], {}, { from_services_and_material: true }),
      ).rejects.toThrow('invalid stored sales');
      expect(state).toEqual(before);
    },
  );
});
