import { describe, expect, test } from 'bun:test';

import { displayTypes, lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

const refusal = 'You cannot modify the product of this order line.';
const states = ['draft', 'sent', 'sale', 'cancel'];
const matrix = lineMethods.flatMap((method) =>
  states.flatMap((ownerState) =>
    [true, false, null].flatMap((locked) =>
      [true, false, null].flatMap((isDownpayment) =>
        [false, true].map(
          (changed) => [method, ownerState, locked, isDownpayment, changed] as const,
        ),
      ),
    ),
  ),
);

describe('Wave 96 stored product-change predicate through real dispatch', () => {
  test.each(matrix)(
    '%# %s owner=%s lock=%s downpayment=%s changed=%s',
    async (method, ownerState, locked, isDownpayment, changed) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: ownerState, locked })],
        saleOrderLine: [lineRow(11n, 10n, { isDownpayment, state: 'draft', locked: false })],
      });
      const before = structuredClone(state);
      const operation = saveLines(prisma, [[1, 11, { product_id: changed ? 31 : 30 }]], method);
      const forbidden =
        changed &&
        (isDownpayment === true ||
          ownerState === 'cancel' ||
          (ownerState === 'sale' && locked === true));
      if (forbidden || locked === true) {
        await expect(operation).rejects.toThrow(forbidden ? refusal : 'locked order');
        expect(state).toEqual(before);
      } else {
        await operation;
        expect(state.saleOrderLine[0]?.productId).toBe(changed ? 31n : 30n);
      }
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      [-2, 0, null, 0.000000000001].flatMap((qtyInvoiced) =>
        [-2, 0, null, 0.000000000001].flatMap((qtyDelivered) =>
          [false, true].map((changed) => [method, qtyInvoiced, qtyDelivered, changed] as const),
        ),
      ),
    ),
  )(
    '%# %s invoiced=%s delivered=%s changed=%s',
    async (method, qtyInvoiced, qtyDelivered, changed) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [
          lineRow(11n, 10n, {
            qtyInvoiced,
            qtyDelivered,
            saleOrderLineInvoices: [{ invoiceLineId: 99n }],
          }),
        ],
      });
      const before = structuredClone(state);
      const operation = saveLines(
        prisma,
        [[1, 11, { product_id: changed ? [31, 'Other'] : [30, 'Chair'] }]],
        method,
      );
      if (changed && ((qtyInvoiced ?? 0) > 0 || (qtyDelivered ?? 0) > 0)) {
        await expect(operation).rejects.toThrow(refusal);
        expect(state).toEqual(before);
      } else {
        await operation;
        expect(state.saleOrderLine[0]?.productId).toBe(changed ? 31n : 30n);
      }
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      ['draft', 'sent'].flatMap((ownerState) =>
        ['qtyInvoiced', 'qtyDelivered'].map((quantity) => [method, ownerState, quantity] as const),
      ),
    ),
  )('%# %s %s ignores positive %s and stale sale state', async (method, ownerState, quantity) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: ownerState })],
      saleOrderLine: [lineRow(11n, 10n, { state: 'sale', [quantity]: 5 })],
    });
    await saveLines(prisma, [[1, 11, { product_id: 31 }]], method);
    expect(state.saleOrderLine[0]?.productId).toBe(31n);
  });

  test.each(
    lineMethods.flatMap((method) =>
      [null, ...displayTypes].flatMap((displayType) =>
        [false, null, undefined].map((product_id) => [method, displayType, product_id] as const),
      ),
    ),
  )(
    '%# %s productless %s unchanged %s on cancelled owner',
    async (method, displayType, product_id) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'cancel' })],
        saleOrderLine: [lineRow(11n, 10n, { productId: null, displayType })],
      });
      await saveLines(prisma, [[1, 11, { product_id }]], method);
      expect(state.saleOrderLine[0]?.productId).toBeNull();
      await expect(saveLines(prisma, [[1, 11, { product_id: 31 }]], method)).rejects.toThrow(
        refusal,
      );
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      [30, [30, 'Forged label'], [30]].map((value) => [method, value] as const),
    ),
  )('%# %s canonical same product %j on down payment', async (method, value) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'cancel' })],
      saleOrderLine: [lineRow(11n, 10n, { isDownpayment: true, qtyInvoiced: 3, qtyDelivered: 2 })],
    });
    await saveLines(prisma, [[1, 11, { product_id: value }]], method);
    expect(state.saleOrderLine[0]?.productId).toBe(30n);
    await expect(saveLines(prisma, [[1, 11, { product_id: false }]], method)).rejects.toThrow(
      refusal,
    );
  });

  test.each(lineMethods)(
    '%s display conversion then product then locked error precedence',
    async (method) => {
      const { prisma } = writePrisma({
        saleOrder: [orderRow({ state: 'sale', locked: true })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      await expect(
        saveLines(prisma, [[1, 11, { display_type: 'line_note', product_id: 31 }]], method),
      ).rejects.toThrow('You cannot change the type');
      await expect(
        saveLines(prisma, [[1, 11, { product_id: 31, name: 'No' }]], method),
      ).rejects.toThrow(refusal);
      await expect(saveLines(prisma, [[1, 11, { product_id: 30 }]], method)).rejects.toThrow(
        'locked order',
      );
    },
  );

  test.each(lineMethods)(
    '%s ordinary edit and nested new-line CREATE are not product changes',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'cancel' })],
        saleOrderLine: [lineRow(11n, 10n, { isDownpayment: true, qtyInvoiced: 3 })],
      });
      await saveLines(
        prisma,
        [
          [1, 11, { name: 'Allowed' }],
          [0, 0, { product_id: 31, price_unit: 25 }],
        ],
        method,
      );
      expect(state.saleOrderLine.map((line) => line.productId)).toEqual([30n, 31n]);
      expect(state.saleOrder[0]?.amountTotal).toBe(125);
    },
  );
});
