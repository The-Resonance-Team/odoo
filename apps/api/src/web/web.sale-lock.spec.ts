import { expect, test } from 'bun:test';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { WebService } from './web.service';
import { callModel } from './web.orm';
import { close, fixture, order, reopen } from './web.sale-actions.spec-support';
import { readFixture, readFlags } from './web.sale-editability.spec-support';
import { saveLines } from './web.sale-order.lines.spec-support';

const lock = 'action_lock';
const unlock = 'action_unlock';

function locks(role = 4n, uid = 7n) {
  const db = fixture(role, uid);
  db.config.lockAction = true;
  return db;
}

test.each([lock, unlock])('%s validates session, arguments and model', async (method) => {
  const { prisma, run, updates } = locks();
  await expect(
    callModel(prisma, { model: 'sale.order', method, args: [[]], kwargs: { uid: 1, sudo: true } }),
  ).rejects.toBeInstanceOf(ForbiddenException);
  await expect(
    callModel(prisma, { model: 'res.partner', method, args: [[1]] }, 7n),
  ).rejects.toBeInstanceOf(BadRequestException);
  expect(await run(method, [[]])).toBe(false);
  await Promise.all(
    [
      [],
      [1],
      [[0]],
      [[-1]],
      [[1.1]],
      [[true]],
      [[null]],
      [[1, '2']],
      [[Number.MAX_SAFE_INTEGER + 1]],
      [[1], {}],
    ].map(async (args) => {
      await expect(run(method, args)).rejects.toBeInstanceOf(BadRequestException);
    }),
  );
  await expect(run(method, [[3, 9, 8, 9]])).rejects.toThrow('sale.order record 9 not found');
  expect(updates).toEqual([]);
});

test.each(['missing', 'public', 'active', 'isShared', 'internal', 'wrongModel'])(
  'deny %s for empty selection',
  async (key) => {
    const db = locks();
    Object.assign(db.config, { [key]: key !== 'active' && key !== 'internal' });
    await expect(db.run(lock, [[]])).rejects.toBeInstanceOf(ForbiddenException);
  },
);

test.each([
  [99n, 7n],
  [99n, 1n],
  [2n, 7n],
])('deny role %s uid %s despite forged kwargs', async (role, uid) => {
  await expect(locks(role, uid).run(unlock)).rejects.toBeInstanceOf(ForbiddenException);
});

test.each([
  [4n, 7n],
  [5n, 7n],
  [6n, 7n],
  [2n, 1n],
])('role %s uid %s within companies only', async (role, uid) => {
  const { state, run, updates } = locks(role, uid);
  Object.assign(state.orders[1]!, { userId: 13n, companyId: 2n });
  state.orders[2]!.companyId = 9n;
  await expect(run(unlock, [[1, 3]])).rejects.toBeInstanceOf(ForbiddenException);
  expect(updates).toEqual([]);
  expect(await run(unlock, [[2, 1, 2]])).toBe(false);
  expect(updates).toEqual([1n, 2n]);
});

test('personal role checks every owner including skipped orders', async () => {
  const { state, run, updates } = locks(7n);
  state.orders[1]!.userId = null;
  Object.assign(state.orders[2]!, { userId: 9n, locked: false });
  await expect(run(unlock, [[1, 3]])).rejects.toBeInstanceOf(ForbiddenException);
  expect(updates).toEqual([]);
  await run(unlock, [[1, 2]]);
  expect(updates).toEqual([1n, 2n]);
});

test.each(['draft', 'sent', 'sale', 'cancel', null])(
  'only lock changes for %s, including explicit null to false',
  async (state) => {
    const db = locks();
    const before = {
      ...order(1n),
      state,
      locked: null,
      invoicingClosed: true,
      invoiceStatus: 'invoiced',
    };
    db.state.orders[0] = { ...before };
    const repeat = async (method: string) => {
      expect(await db.run(method, [[1, 1]])).toBe(false);
      expect(await db.run(method)).toBe(false);
      expect(db.state.orders[0]).toEqual({ ...before, locked: method === lock });
    };
    await repeat(unlock);
    await repeat(lock);
    await repeat(unlock);
    expect(db.updates).toEqual([1n, 1n, 1n]);
    expect(db.state.notes).toEqual([]);
  },
);

test('lost guard rolls back earlier updates', async () => {
  const db = locks();
  db.config.stale = 2n;
  const before = structuredClone(db.state);
  await expect(db.run(unlock, [[2, 1]])).rejects.toBeInstanceOf(ConflictException);
  expect(db.updates).toEqual([1n, 2n]);
  expect(db.state).toEqual(before);
});

test('invoicing and locking preserve each other in both directions', async () => {
  const db = fixture();
  await db.run(close);
  const closed = { ...order(1n), invoicingClosed: true, invoiceStatus: 'invoiced' };
  expect(db.state.orders[0]).toEqual(closed);
  db.config.lockAction = true;
  await db.run(unlock);
  expect(db.state.orders[0]).toEqual({ ...closed, locked: false });
  await db.run(lock);
  expect(db.state.orders[0]).toEqual(closed);
  db.config.lockAction = false;
  await db.run(reopen);
  expect(db.state.orders[0]).toEqual({ ...order(1n), invoicingClosed: false });
  expect(db.state.notes.map((note) => note.body)).toEqual([
    'Invoicing closed',
    'Invoicing reopened',
  ]);
});

test('live lock controls nested and direct reads and protected edits with totals', async () => {
  const db = locks();
  const { prisma, state } = readFixture(
    {},
    { state: 'draft', saleOrderLineInvoices: [{ accountMoveLineId: 42n }] },
  );
  db.state.orders[0] = Object.assign(state.saleOrder[0]!, order(10n), { locked: null });
  const before = structuredClone(state.saleOrderLine);
  const check = async (locked: boolean) => {
    const flags = { id: 11, product_updatable: !locked, product_uom_readonly: true };
    expect((await readFlags(prisma))[0]).toEqual(flags);
    expect(
      await callModel(prisma, {
        model: 'sale.order',
        method: 'web_read',
        args: [[10]],
        kwargs: {
          specification: {
            locked: {},
            order_line: { fields: { product_updatable: {}, product_uom_readonly: {} } },
          },
        },
      }),
    ).toEqual([{ id: 10, locked, order_line: [flags] }]);
  };
  await check(false);
  await db.run(lock, [[10]]);
  await check(true);
  const edit = () => saveLines(prisma, [[1, 11, { price_unit: 25 }]]);
  await expect(edit()).rejects.toThrow('locked order');
  await db.run(unlock, [[10]]);
  await check(false);
  expect(state.saleOrderLine).toEqual(before);
  await edit();
  expect(state.saleOrderLine[0]).toMatchObject({ priceTotal: 25, state: 'draft' });
  expect(state.saleOrder[0]).toMatchObject({ amountTotal: 25 });
});

test('both dataset families return false and deduplicate in caller order', async () => {
  const db = locks();
  const service = new WebService(db.prisma);
  const call = {
    model: 'sale.order',
    method: unlock,
    args: [[3, 1, 3, 2]],
    kwargs: { context: { send_email: true } },
  };
  expect(await service.callKw(call, 7n)).toBe(false);
  expect(await service.callButton({ ...call, method: lock }, 7n)).toBe(false);
  expect(db.selections).toEqual([
    [3n, 1n, 2n],
    [3n, 1n, 2n],
  ]);
  expect(db.updates).toEqual([1n, 2n, 3n, 1n, 2n, 3n]);
  expect(db.state.notes).toEqual([]);
});

test('unexpected persistence errors stay private', async () => {
  const db = locks();
  db.config.fail = true;
  await expect(db.run(unlock)).rejects.toThrow('Could not update sale order lock');
  expect(db.state.orders[0]).toEqual(order(1n));
});
