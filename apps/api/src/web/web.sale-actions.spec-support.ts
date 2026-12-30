import { expect } from 'bun:test';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

export const close = 'action_close_invoicing';
export const reopen = 'action_reopen_order';
const roles = [
  'base.group_user',
  'base.group_system',
  'base.group_public',
  'sales_team.group_sale_manager',
  'sales_team.group_sale_salesman_all_leads',
  'account.group_account_invoice',
  'sales_team.group_sale_salesman',
];
export const order = (id: bigint) => ({
  id,
  name: `SO${id}`,
  state: 'sale' as string | null,
  locked: true as boolean | null,
  userId: 7n as bigint | null,
  companyId: 1n,
  invoicingClosed: null as boolean | null,
  invoiceStatus: 'no',
  amountTotal: 91,
});
type Row = Record<string, unknown>;
export function fixture(role = 4n, uid = 7n) {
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
    lockAction: false,
    stale: 0n,
  };
  const selections: bigint[][] = [];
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
          findMany: ({ where, select }: { where: { id: { in: bigint[] } }; select: Row }) => {
            selections.push([...where.id.in]);
            if (config.lockAction)
              expect(select).toEqual({
                id: true,
                state: true,
                userId: true,
                companyId: true,
                locked: true,
              });
            return structuredClone(draft.orders.filter((row) => where.id.in.includes(row.id)));
          },
          updateMany: ({ where, data }: { where: Row; data: Row }) => {
            const row = draft.orders.find((o) => o.id === where.id)!;
            if (config.lockAction) {
              const { id, userId, companyId, state: orderState, locked } = row;
              expect(where).toEqual({ id, userId, companyId, state: orderState, locked });
              expect(data).toEqual({ locked: expect.any(Boolean) });
              if (config.fail) throw new Error('private SQL detail');
            } else {
              expect(where).toMatchObject({
                id: row.id,
                userId: row.userId,
                companyId: row.companyId,
                state: row.state,
                invoicingClosed: row.invoicingClosed,
              });
              expect(Object.keys(data).sort()).toEqual(['invoiceStatus', 'invoicingClosed']);
            }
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
            expect(config.lockAction).toBe(false);
            draft.notes.push(...data);
            if (config.fail) throw new Error('private SQL detail');
            return { count: data.length };
          },
        },
      });
      draft.orders.forEach((row, index) => Object.assign(state.orders[index]!, row));
      state.notes = draft.notes;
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
          sudo: true,
          user_id: 7,
          company_id: 1,
          groups: roles,
          ids: [1],
          context: {
            uid: 1,
            sudo: true,
            user_id: 7,
            company_id: 1,
            state: 'sale',
            allowed_company_ids: [9],
            groups: roles,
          },
        },
      },
      actor,
    );
  return { state, config, selections, updates, lines, run, prisma };
}
