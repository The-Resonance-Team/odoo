import { describe, expect, test } from 'bun:test';

import { displayTypes, lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

const protectedValues = [
  { product_id: 30 },
  { name: 'Line 11' },
  { price_unit: 100 },
  { product_uom_qty: 1 },
  { discount: 0 },
  { order_id: 10 },
];
const states = ['draft', 'sent', 'sale', 'cancel'];
const lockedCases = lineMethods.flatMap((method) =>
  states.flatMap((state) => protectedValues.map((values) => [method, state, values] as const)),
);
const unlockedCases = lineMethods.flatMap((method) =>
  [false, null].flatMap((locked) =>
    states.flatMap((state) =>
      protectedValues.map((values) => [method, locked, state, values] as const),
    ),
  ),
);

describe('Wave 95 current-owner locked sales writes', () => {
  test.each(lockedCases)(
    '%# %s rejects presence, including same value',
    async (method, state, values) => {
      const { prisma, state: db } = writePrisma({
        saleOrder: [orderRow({ state, locked: true })],
        saleOrderLine: [lineRow(11n, 10n, { locked: false, state: 'draft' })],
      });
      const before = structuredClone(db);
      await expect(saveLines(prisma, [[1, 11, values]], method)).rejects.toThrow('locked order');
      expect(db).toEqual(before);
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      [
        { product_id: 31 },
        { name: 'Changed' },
        { price_unit: 25 },
        { product_uom_qty: 2 },
        { discount: 10 },
        { order_id: 20 },
      ].map((values) => [method, values] as const),
    ),
  )('%# %s rejects changed protected values as well as same values', async (method, values) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ locked: true }), orderRow({ id: 20n })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[1, 11, values]], method)).rejects.toThrow('locked order');
    expect(state).toEqual(before);
  });
  test.each(unlockedCases)(
    '%# %s allows false/null lock in every state',
    async (method, locked, state, values) => {
      const { prisma, state: db } = writePrisma({
        saleOrder: [orderRow({ state, locked })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      await saveLines(prisma, [[1, 11, values]], method);
      expect(db.saleOrderLine[0]).toMatchObject({ orderId: 10n, name: 'Line 11', priceUnit: 100 });
    },
  );

  test.each(
    lineMethods.flatMap((method) => [null, ...displayTypes].map((type) => [method, type] as const)),
  )(
    '%# %s display_type with protected fields does not bypass lock',
    async (method, displayType) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true })],
        saleOrderLine: [lineRow(11n, 10n, { displayType })],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [[1, 11, { display_type: displayType, name: 'Edit' }]], method),
      ).rejects.toThrow('locked order');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)('%s type-change error precedes lock error', async (method) => {
    const { prisma } = writePrisma({
      saleOrder: [orderRow({ locked: true })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    await expect(
      saveLines(prisma, [[1, 11, { display_type: 'line_note', name: 'Edit' }]], method),
    ).rejects.toThrow('You cannot change the type');
  });

  test.each(lineMethods)(
    '%s allows non-protected changes and create on locked order',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true })],
        saleOrderLine: [lineRow(11n, 10n, { displayType: 'line_subsection' })],
      });
      await saveLines(
        prisma,
        [
          [1, 11, { display_type: 'line_section', sequence: 3 }],
          [
            0,
            0,
            { name: 'New note', display_type: 'line_note', product_uom_qty: 0, price_unit: 0 },
          ],
        ],
        method,
      );
      expect(state.saleOrderLine[0]).toMatchObject({ displayType: 'line_section', sequence: 3 });
      expect(state.saleOrderLine[1]).toMatchObject({ name: 'New note', orderId: 10n });
    },
  );

  test.each(lineMethods.flatMap((method) => [0, 1].map((invoices) => [method, invoices] as const)))(
    '%# %s down-payment name exemption ignores invoice existence',
    async (method, invoices) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true })],
        saleOrderLine: [
          lineRow(11n, 10n, {
            isDownpayment: true,
            saleOrderLineInvoices: invoices ? [{ invoiceLineId: 99n }] : [],
          }),
        ],
      });
      await saveLines(prisma, [[1, 11, { name: 'Renamed', sequence: 4 }]], method);
      expect(state.saleOrderLine[0]).toMatchObject({ name: 'Renamed', sequence: 4 });
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [[1, 11, { name: 'No', discount: 0 }]], method),
      ).rejects.toThrow('locked order');
      expect(state).toEqual(before);
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      [false, null].map((isDownpayment) => [method, isDownpayment] as const),
    ),
  )('%# %s ordinary name stays protected', async (method, isDownpayment) => {
    const { prisma } = writePrisma({
      saleOrder: [orderRow({ locked: true })],
      saleOrderLine: [lineRow(11n, 10n, { isDownpayment })],
    });
    await expect(saveLines(prisma, [[1, 11, { name: 'No' }]], method)).rejects.toThrow(
      'locked order',
    );
  });

  test.each(
    lineMethods.flatMap((method) =>
      protectedValues
        .filter((values) => !('name' in values))
        .map((values) => [method, values] as const),
    ),
  )('%# %s down-payment name cannot exempt another protected field', async (method, values) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ locked: true })],
      saleOrderLine: [lineRow(11n, 10n, { isDownpayment: true })],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [[1, 11, { name: 'Allowed alone', ...values }]], method),
    ).rejects.toThrow('locked order');
    expect(state).toEqual(before);
  });

  test.each(lineMethods)(
    '%s locked subsection conversion is not an exemption for price',
    async (method) => {
      const { prisma } = writePrisma({
        saleOrder: [orderRow({ locked: true })],
        saleOrderLine: [lineRow(11n, 10n, { displayType: 'line_subsection' })],
      });
      await expect(
        saveLines(prisma, [[1, 11, { display_type: 'line_section', price_unit: 0 }]], method),
      ).rejects.toThrow('locked order');
    },
  );
  test.each([undefined, 'false', 0, 1])('%# corrupt stored lock fails closed', async (locked) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ locked })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[1, 11, { price_unit: 100 }]])).rejects.toThrow(
      'owning order lock',
    );
    expect(state).toEqual(before);
  });

  test.each([null, undefined, 0n, 999n])(
    '%# missing/corrupt owner fails closed for protected writes',
    async (orderId) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow()],
        saleOrderLine: [lineRow(11n, 10n, { orderId })],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[1, 11, { price_unit: 100 }]])).rejects.toThrow(
        'owning order',
      );
      expect(state).toEqual(before);
    },
  );

  test.each([undefined, 'true', 0])(
    '%# invalid down-payment flag cannot exempt name',
    async (isDownpayment) => {
      const { prisma } = writePrisma({
        saleOrder: [orderRow({ locked: true })],
        saleOrderLine: [lineRow(11n, 10n, { isDownpayment })],
      });
      await expect(saveLines(prisma, [[1, 11, { name: 'No' }]])).rejects.toThrow(
        'down payment flag',
      );
    },
  );

  test.each([
    'product_uom_id',
    'tax_ids',
    'analytic_distribution',
    'is_downpayment',
    'locked',
    'state',
  ])('%s remains unwritable', async (field) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow()],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[1, 11, { [field]: false }]])).rejects.toThrow();
    expect(state).toEqual(before);
  });
});
