import { describe, expect, test } from 'bun:test';

import { displayTypes, lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

const types = [null, ...displayTypes];
const changes = lineMethods.flatMap((method) =>
  ['draft', 'sent', 'sale', 'cancel'].flatMap((state) =>
    types.flatMap((oldType) =>
      types
        .filter(
          (newType) =>
            newType !== oldType && !(oldType === 'line_subsection' && newType === 'line_section'),
        )
        .map((newType) => [method, state, oldType, newType] as const),
    ),
  ),
);

describe('sales display type write exceptions', () => {
  test.each(changes)('%s in %s refuses %s -> %s', async (method, state, oldType, newType) => {
    const { prisma, state: db } = writePrisma({
      saleOrder: [orderRow({ state })],
      saleOrderLine: [lineRow(11n, 10n, { displayType: oldType })],
    });
    const before = structuredClone(db);
    await expect(saveLines(prisma, [[1, 11, { display_type: newType }]], method)).rejects.toThrow(
      'You cannot change the type of a sale order line',
    );
    expect(db).toEqual(before);
  });

  test.each(
    lineMethods.flatMap((method) =>
      ['draft', 'sent', 'sale', 'cancel'].map((state) => [method, state] as const),
    ),
  )('%s in %s allows subsection to section then deletion', async (method, orderState) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: orderState })],
      saleOrderLine: [lineRow(11n, 10n, { displayType: 'line_subsection' })],
    });
    await saveLines(
      prisma,
      [
        [1, 11, { display_type: 'line_section' }],
        [2, 11, 0],
      ],
      method,
    );
    expect(state.saleOrderLine).toEqual([]);
  });

  test.each(
    lineMethods.flatMap((method) =>
      [false, null, ...displayTypes].map((type) => [method, type] as const),
    ),
  )('%s permits same normalized display type %s and unrelated edits', async (method, type) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [lineRow(11n, 10n, { displayType: type || null })],
    });
    await saveLines(
      prisma,
      [[1, 11, { display_type: type, name: 'Edited', price_unit: 25 }]],
      method,
    );
    expect(state.saleOrderLine[0]).toMatchObject({ displayType: type || null, name: 'Edited' });
    expect(state.saleOrder[0]?.amountTotal).toBe(type ? 0 : 25);
  });

  test.each(lineMethods)('%s rejects product-to-note deletion bypass', async (method) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(
        prisma,
        [
          [1, 11, { display_type: 'line_note', price_unit: 0, product_uom_qty: 0 }],
          [2, 11, 0],
        ],
        method,
      ),
    ).rejects.toThrow('You cannot change the type');
    expect(state).toEqual(before);
  });

  test.each(
    lineMethods.flatMap((method) =>
      [false, null, ...displayTypes].map((type) => [method, type] as const),
    ),
  )('%s CREATE uses nullable display conversion for %s', async (method, displayType) => {
    const { prisma, state } = writePrisma({ saleOrder: [orderRow({ state: 'sale' })] });
    await saveLines(
      prisma,
      [[0, 0, { name: 'Created', display_type: displayType, price_unit: 0, product_uom_qty: 0 }]],
      method,
    );
    expect(state.saleOrderLine[0]).toMatchObject({
      displayType: displayType || null,
      orderId: 10n,
    });
    expect(state.saleOrder[0]?.amountTotal).toBe(0);
  });
});
