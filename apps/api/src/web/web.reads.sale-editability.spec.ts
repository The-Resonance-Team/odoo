import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  flagNames,
  readFixture,
  readFlags,
  readMethods,
} from './web.sale-editability.spec-support';
import { saveLines } from './web.sale-order.lines.spec-support';
import { header, sessionUser } from './web.sale-order.spec-support';

const states = ['draft', 'sent', 'sale', 'cancel'];
const flags = [true, false, null];
const quantities = [1, '0.000000000001', 0, -2, null];

describe('Wave 97 persisted sales-line editability dispatch', () => {
  test.each(readMethods)('%s preserves values, owner differences and ordering', async (method) => {
    const { prisma } = readFixture({ state: 'cancel' }, { state: 'draft' });
    const records = await readFlags(prisma, method, [...flagNames, 'name', 'price_unit']);
    expect(records).toEqual(
      (method.includes('search') ? [21, 11] : [11, 21]).map((id) => ({
        id,
        name: `Line ${id}`,
        price_unit: 100,
        product_updatable: id === 21,
        product_uom_readonly: id === 11,
      })),
    );
    expect(JSON.parse(JSON.stringify(records))).toEqual(records);
  });

  test.each(
    states.flatMap((state) =>
      flags.flatMap((locked) =>
        flags.flatMap((isDownpayment) =>
          quantities.flatMap((qtyInvoiced) =>
            quantities.map(
              (qtyDelivered) => [state, locked, isDownpayment, qtyInvoiced, qtyDelivered] as const,
            ),
          ),
        ),
      ),
    ),
  )(
    '%# state=%s lock=%s down=%s invoiced=%s delivered=%s',
    async (state, locked, isDownpayment, qtyInvoiced, qtyDelivered) => {
      const { prisma } = readFixture(
        { state, locked },
        {
          isDownpayment,
          qtyInvoiced,
          qtyDelivered,
          state: state === 'sale' ? 'draft' : 'sale',
          saleOrderLineInvoices: [{ accountMoveLineId: 99n }],
        },
      );
      expect((await readFlags(prisma))[0]).toEqual({
        id: 11,
        product_updatable: !(
          isDownpayment === true ||
          state === 'cancel' ||
          (state === 'sale' &&
            (locked === true || Number(qtyInvoiced) > 0 || Number(qtyDelivered) > 0))
        ),
        product_uom_readonly: state === 'sale' || state === 'cancel',
      });
    },
  );

  test.each([null, 'line_section', 'line_subsection', 'line_note'])(
    'productless/display %s does not alter the decision',
    async (displayType) => {
      const { prisma } = readFixture({ state: 'sale' }, { productId: null, displayType });
      expect((await readFlags(prisma))[0]).toEqual({
        id: 11,
        product_updatable: true,
        product_uom_readonly: true,
      });
    },
  );

  test.each(flagNames)(
    '%s is readonly Boolean metadata and independently selected',
    async (field) => {
      const { prisma } = readFixture();
      expect(
        await callModel(prisma, {
          model: 'sale.order.line',
          method: 'fields_get',
          args: [[field], ['type', 'readonly']],
        }),
      ).toEqual({ [field]: { type: 'boolean', readonly: true } });
      const all = await callModel(prisma, {
        model: 'sale.order.line',
        method: 'read',
        args: [[11]],
      });
      expect(JSON.parse(JSON.stringify(all))).toMatchObject([
        { id: 11, product_updatable: true, product_uom_readonly: false },
      ]);
      await Promise.all(
        readMethods.map(async (method) => {
          expect((await readFlags(prisma, method, [field]))[0]).toEqual({
            id: method.includes('search') ? 21 : 11,
            [field]: field === 'product_updatable',
          });
        }),
      );
    },
  );

  test.each(['web_read', 'web_search_read'])(
    '%s parent nested lines project both flags',
    async (method) => {
      const { prisma } = readFixture();
      const result = await callModel(prisma, {
        model: 'sale.order',
        method,
        args: [method === 'web_read' ? [10] : []],
        kwargs: {
          specification: {
            order_line: { fields: Object.fromEntries(flagNames.map((f) => [f, {}])) },
          },
        },
      });
      const line = (id: number) => ({ id, product_updatable: true, product_uom_readonly: false });
      expect(method === 'web_read' ? result : (result as { records: unknown }).records).toEqual(
        method === 'web_read'
          ? [{ id: 10, order_line: [line(11)] }]
          : [
              { id: 20, order_line: [line(21)] },
              { id: 10, order_line: [line(11)] },
            ],
      );
    },
  );

  test('fresh reads follow persisted header, inverse and product changes', async () => {
    const { prisma } = readFixture({}, {}, { state: 'sale', locked: true });
    expect((await readFlags(prisma))[0]?.product_updatable).toBe(true);
    await saveLines(prisma, [[1, 11, { product_id: false }]], 'write', [10], { name: 'Renamed' });
    expect((await readFlags(prisma, 'read', ['order_id', 'product_id']))[0]).toEqual({
      id: 11,
      order_id: [10, 'Renamed'],
      product_id: false,
    });
    expect((await readFlags(prisma))[0]).toEqual({
      id: 11,
      product_updatable: true,
      product_uom_readonly: false,
    });
    await saveLines(prisma, [[1, 11, { order_id: 20 }]]);
    await Promise.all(
      readMethods.map(async (method) => {
        expect((await readFlags(prisma, method)).find((row) => row.id === 11)).toEqual({
          id: 11,
          product_updatable: false,
          product_uom_readonly: true,
        });
      }),
    );
  });

  test.each(
    flagNames.flatMap((field) =>
      ['write', 'web_save', 'create', 'save_create'].map((method) => [field, method] as const),
    ),
  )('%s refused in parent %s', async (field, method) => {
    const { prisma, state } = readFixture();
    const before = structuredClone(state);
    const creating = method === 'create' || method === 'save_create';
    const values = {
      ...(creating ? header : {}),
      order_line: [[creating ? 0 : 1, creating ? 0 : 11, { [field]: true }]],
    };
    await expect(
      callModel(
        prisma,
        {
          model: 'sale.order',
          method: method === 'save_create' ? 'web_save' : method,
          args: method === 'create' ? [values] : [creating ? [] : [10], values],
          kwargs: { specification: {} },
        },
        sessionUser,
      ),
    ).rejects.toThrow();
    expect(state).toEqual(before);
  });

  test.each(
    flagNames.flatMap((field) =>
      ['write', 'create', 'web_save', 'unlink', 'web_unlink'].map(
        (method) => [field, method] as const,
      ),
    ),
  )('direct %s %s remains read-only', async (field, method) => {
    const { prisma } = readFixture();
    await expect(
      callModel(
        prisma,
        {
          model: 'sale.order.line',
          method,
          args: [[11], { [field]: true }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('sale.order.line is read-only');
  });

  test('defaults and onchange do not provide unsaved computed authority', async () => {
    const { prisma } = readFixture();
    expect(
      await callModel(prisma, {
        model: 'sale.order.line',
        method: 'default_get',
        args: [flagNames],
      }),
    ).toEqual({ product_updatable: false, product_uom_readonly: false });
    expect(
      await callModel(prisma, {
        model: 'sale.order.line',
        method: 'onchange',
        args: [[], { product_updatable: true, product_uom_readonly: true }, flagNames, {}],
      }),
    ).toEqual({ value: {}, warning: false });
  });
});
