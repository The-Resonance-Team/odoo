import { expect, test } from 'bun:test';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const close = 'action_close_invoicing';
const reopen = 'action_reopen_order';
const roles = [
  'base.group_user',
  'base.group_system',
  'base.group_public',
  'sales_team.group_sale_manager',
  'sales_team.group_sale_salesman_all_leads',
  'account.group_account_invoice',
  'sales_team.group_sale_salesman',
];
const order = (id: bigint) => ({
  id,
  name: `SO${id}`,
  state: 'sale' as string | null,
  locked: true,
  userId: 7n as bigint | null,
  companyId: 1n,
  invoicingClosed: null as boolean | null,
  invoiceStatus: 'no',
  amountTotal: 91,
});
type Row = Record<string, unknown>;
function fixture(role = 4n, uid = 7n) {
  const state = { orders: [order(1n), order(2n), order(3n)], notes: [] as Row[] };
  const config = {
    active: true,
    isShared: null as boolean | null,
    internal: true,
    missing: false,
    public: false,
    wrongModel: false,
    subtype: false,
    fail: false,
    stale: 0n,
  };
  const updates: bigint[] = [];
  const lines: Row[] = [];
  const prisma = prismaWith({
    async $transaction(work: (tx: unknown) => Promise<unknown>) {
      const draft = structuredClone(state);
      const identifiers = roles.map((xmlid, index) => {
        const [module, name] = xmlid.split('.');
        const recordId = BigInt(index + 1);
        return {
          module,
          name,
          recordId,
          modelName: config.wrongModel && recordId === role ? 'res.users' : 'res.groups',
        };
      });
      const result = await work({
        user: {
          findUnique: ({ where }: { where: Row }) =>
            where.id !== uid || config.missing
              ? null
              : {
                  id: uid,
                  active: config.active,
                  isShared: config.isShared,
                  partnerId: 33n,
                  defaultCompanyId: 1n,
                  companies: [{ companyId: 2n }],
                },
        },
        userRole: {
          findMany: ({ where }: { where: Row }) => {
            expect(where).toEqual({ userId: uid });
            return [{ roleId: 80n }, ...(config.public ? [{ roleId: 3n }] : [])];
          },
        },
        roleInheritance: {
          findMany: () =>
            [role, ...(config.internal ? [1n] : [])].map((impliedRoleId) => ({
              roleId: 80n,
              impliedRoleId,
            })),
        },
        externalIdentifier: {
          findMany: ({ where }: { where: { module?: string; recordId?: { in: bigint[] } } }) =>
            identifiers.filter((row) =>
              where.module
                ? row.module === where.module
                : where.recordId?.in.includes(row.recordId),
            ),
          findUnique: ({ where }: { where: Row }) => {
            expect(where).toEqual({ module_name: { module: 'mail', name: 'mt_note' } });
            return config.subtype ? { modelName: 'mail.message.subtype', recordId: 45n } : null;
          },
        },
        saleOrder: {
          findMany: ({ where }: { where: { id: { in: bigint[] } } }) =>
            structuredClone(draft.orders.filter((row) => where.id.in.includes(row.id))),
          updateMany: ({ where, data }: { where: Row; data: Row }) => {
            const row = draft.orders.find((o) => o.id === where.id)!;
            expect(where).toMatchObject({
              id: row.id,
              userId: row.userId,
              companyId: row.companyId,
              state: row.state,
              invoicingClosed: row.invoicingClosed,
            });
            expect(Object.keys(data).sort()).toEqual(['invoiceStatus', 'invoicingClosed']);
            updates.push(row.id);
            if (config.stale === row.id) return { count: 0 };
            Object.assign(row, data);
            return { count: 1 };
          },
        },
        saleOrderLine: {
          findMany: ({ where }: { where: { orderId: { in: bigint[] } } }) =>
            lines.filter((line) => where.orderId.in.includes(line.orderId as bigint)),
        },
        mailMessage: {
          createMany: ({ data }: { data: Row[] }) => {
            draft.notes.push(...data);
            if (config.fail) throw new Error('private SQL detail');
            return { count: data.length };
          },
        },
      });
      Object.assign(state, draft);
      return result;
    },
  });
  const run = (method = close, args: unknown[] = [[1]], actor: bigint | undefined = uid) =>
    callModel(
      prisma,
      {
        model: 'sale.order',
        method,
        args,
        kwargs: {
          uid: 1,
          ids: [1],
          context: { uid: 1, state: 'sale', allowed_company_ids: [9], groups: roles },
        },
      },
      actor,
    );
  return { state, config, updates, lines, run, prisma };
}
test('anonymous caller cannot authenticate via kwargs', async () => {
  await expect(
    callModel(fixture().prisma, {
      model: 'sale.order',
      method: close,
      args: [[]],
      kwargs: { uid: 1 },
    }),
  ).rejects.toBeInstanceOf(ForbiddenException);
});
test.each(['missing', 'public', 'active', 'isShared', 'internal', 'wrongModel'])(
  'deny invalid %s even for empty batch',
  async (key) => {
    const db = fixture();
    Object.assign(db.config, { [key]: key !== 'active' && key !== 'internal' });
    await expect(db.run(reopen, [[]])).rejects.toBeInstanceOf(ForbiddenException);
  },
);
test.each([
  [99n, 7n],
  [99n, 1n],
  [2n, 7n],
])('deny role %s for user %s', async (role, uid) => {
  await expect(fixture(role, uid).run()).rejects.toBeInstanceOf(ForbiddenException);
});
test.each([close, reopen])('%s validates arguments and model', async (method) => {
  const { run, updates, prisma } = fixture();
  expect(await run(method, [[]])).toBe(false);
  await Promise.all(
    [[], [1], [[0]], [[1, '2']], [[1], {}], [[1, 9]]].map(async (args) => {
      await expect(run(method, args)).rejects.toBeInstanceOf(BadRequestException);
    }),
  );
  await expect(
    callModel(prisma, { model: 'res.partner', method, args: [[1]] }, 7n),
  ).rejects.toBeInstanceOf(BadRequestException);
  expect(updates).toEqual([]);
});
test.each([
  [4n, 7n],
  [5n, 7n],
  [6n, 7n],
  [2n, 1n],
])('role %s user %s respects company membership', async (role, uid) => {
  const db = fixture(role, uid);
  Object.assign(db.state.orders[1]!, { companyId: 2n, userId: 13n });
  db.state.orders[2]!.companyId = 9n;
  await expect(db.run(close, [[1, 3]])).rejects.toBeInstanceOf(ForbiddenException);
  expect(db.updates).toEqual([]);
  expect(await db.run(close, [[2, 1]])).toBe(false);
});
test('salesman can change own and unassigned orders only', async () => {
  const { state, run, updates } = fixture(7n);
  state.orders[1]!.userId = null;
  state.orders[2]!.userId = 9n;
  await expect(run(close, [[1, 3]])).rejects.toBeInstanceOf(ForbiddenException);
  expect(updates).toEqual([]);
  expect(await run(close, [[1, 2]])).toBe(false);
});
test('reject all non-sale states in request order before writing', async () => {
  const { state, run, updates } = fixture();
  state.orders[0]!.state = null;
  state.orders[2]!.state = 'draft';
  await expect(run(close, [[3, 2, 1, 3]])).rejects.toThrow(
    "Cannot close SO3, SO1: must be in 'Sales Order' state.",
  );
  expect(updates).toEqual([]);
});
test('locked orders, stable updates, stale status repair, no-op repeats and internal notes', async () => {
  const { run, state, config, updates } = fixture();
  expect(await run(close, [[2, 1, 2]])).toBe(false);
  expect(updates).toEqual([1n, 2n]);
  expect(state.orders[0]).toEqual({
    ...order(1n),
    invoicingClosed: true,
    invoiceStatus: 'invoiced',
  });
  state.orders[0]!.invoiceStatus = 'no';
  await run(close, [[1, 2]]);
  expect(state.orders[0]!.invoiceStatus).toBe('invoiced');
  config.subtype = true;
  state.orders[0]!.state = 'cancel';
  expect(await run(reopen, [[1, 3]])).toBe(false);
  expect(await run(reopen, [[1, 3]])).toBe(false);
  expect(state.orders[0]).toEqual({ ...order(1n), state: 'cancel', invoicingClosed: false });
  expect(state.orders[2]).toEqual(order(3n));
  const note = {
    model: 'sale.order',
    authorId: 33n,
    messageType: 'notification',
    isInternal: true,
    emailAddSignature: false,
    date: expect.any(Date),
    subtypeId: null,
    body: 'Invoicing closed',
  };
  expect(state.notes).toEqual([
    { ...note, resId: 1n },
    { ...note, resId: 2n },
    { ...note, resId: 1n, body: 'Invoicing reopened', subtypeId: 45n },
  ]);
});
test('lost conditional update and note failure roll back the batch', async () => {
  const { state, run, config } = fixture();
  const before = structuredClone(state);
  config.stale = 2n;
  await expect(run(close, [[2, 1]])).rejects.toBeInstanceOf(ConflictException);
  expect(state).toEqual(before);
  config.stale = 0n;
  config.fail = true;
  await expect(run(close, [[1, 2]])).rejects.toThrow('Could not update sale order invoicing');
  expect(state).toEqual(before);
});
test.each([
  [{}, 'no', 'to invoice'],
  [{ productId: 5n }, 'no', 'no'],
  [{ productId: null, order: { company: { companySale: null } } }, 'no', 'no'],
  [{ saleOrderLineDelivery: { isDelivery: true } }, 'no', 'no'],
  [{ saleOrderLineSaleLoyalty: { rewardId: 7n } }, 'no', 'no'],
  [{ productId: 5n }, null, 'to invoice'],
  [{ invoiceStatus: 'invoiced' }, null, 'no'],
  [{ invoiceStatus: 'upselling' }, 'invoiced', 'upselling'],
  [{ invoiceStatus: 'invoiced' }, 'invoiced', 'invoiced'],
] as const)('reopen case %# with stored status and sidecars', async (extra, status, expected) => {
  const { lines, state, run } = fixture();
  const line = {
    orderId: 1n,
    order: { company: { companySale: { saleDiscountProductId: 5n } } },
    productId: 4n,
    invoiceStatus: 'to invoice',
    displayType: null,
    isDownpayment: null,
    saleOrderLineDelivery: null,
    saleOrderLineSaleLoyalty: null,
  };
  lines.push(
    { ...line, ...extra },
    { ...line, invoiceStatus: status },
    { ...line, isDownpayment: true },
    { ...line, displayType: 'line_note' },
  );
  await run();
  await run(reopen);
  expect(state.orders[0]!.invoiceStatus).toBe(expected);
});
