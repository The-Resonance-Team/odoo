import { describe, expect, test } from 'bun:test';

import { readFixture, readFlags, readMethods } from './web.sale-editability.spec-support';

const corruptLines = [
  { isDownpayment: undefined },
  { isDownpayment: 'false' },
  { isDownpayment: 0 },
  ...['qtyInvoiced', 'qtyDelivered'].flatMap((field) =>
    [undefined, NaN, Infinity, '', true, [], {}, 'bad'].map((value) => ({ [field]: value })),
  ),
];
const corruptOwners = [
  { state: undefined },
  { state: null },
  { state: 'done' },
  { locked: undefined },
  { locked: 'false' },
  { locked: 0 },
];

describe('Wave 97 computed-field validation stays projection-local', () => {
  test.each(readMethods.flatMap((method) => corruptLines.map((line) => [method, line] as const)))(
    '%# %s invalid stored line %j',
    async (method, line) => {
      const { prisma } = readFixture({}, line);
      expect((await readFlags(prisma, method, ['name'])).find((row) => row.id === 11)).toEqual({
        id: 11,
        name: 'Line 11',
      });
      await expect(readFlags(prisma, method, ['product_updatable'])).rejects.toThrow(
        'invalid stored sales',
      );
      expect(
        (await readFlags(prisma, method, ['product_uom_readonly'])).find((row) => row.id === 11),
      ).toEqual({ id: 11, product_uom_readonly: false });
    },
  );

  test.each(
    readMethods.flatMap((method) => corruptOwners.map((owner) => [method, owner] as const)),
  )('%# %s invalid current owner %j', async (method, owner) => {
    const { prisma } = readFixture(owner);
    expect((await readFlags(prisma, method, ['name'])).find((row) => row.id === 11)).toEqual({
      id: 11,
      name: 'Line 11',
    });
    await expect(readFlags(prisma, method, ['product_updatable'])).rejects.toThrow('owning order');
    if (Object.hasOwn(owner, 'state')) {
      await expect(readFlags(prisma, method, ['product_uom_readonly'])).rejects.toThrow(
        'owning order',
      );
    } else {
      expect(
        (await readFlags(prisma, method, ['product_uom_readonly'])).find((row) => row.id === 11),
      ).toEqual({ id: 11, product_uom_readonly: false });
    }
  });

  test('SQL-null/False conversions and invoice-link independence', async () => {
    const { prisma } = readFixture(
      { state: 'sale', locked: null },
      {
        isDownpayment: null,
        qtyInvoiced: false,
        qtyDelivered: null,
        saleOrderLineInvoices: [{ accountMoveLineId: 99n }],
      },
    );
    expect((await readFlags(prisma))[0]).toEqual({
      id: 11,
      product_updatable: true,
      product_uom_readonly: true,
    });
  });
});
