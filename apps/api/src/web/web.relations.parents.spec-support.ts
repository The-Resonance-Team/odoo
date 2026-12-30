import { callModel } from './web.orm';
import * as sale from './web.sale-order.spec-support';
import * as purchase from './web.purchase-order.spec-support';
import * as account from './web.account-move.spec-support';

import type { PrismaService } from '@odoo/pkg-db';

type Row = Record<string, unknown>;
export type Method = 'write' | 'web_save';
interface Options {
  destination?: Row;
  failCompute?: boolean;
  failForeignKey?: boolean;
}

/** Dispatcher regressions use existing transactional doubles, not a real database. */
export const paths = [
  { model: 'sale.order', relation: 'order_line', inverse: 'order_id', column: 'orderId' },
  { model: 'purchase.order', relation: 'order_line', inverse: 'order_id', column: 'orderId' },
  { model: 'account.move', relation: 'line_ids', inverse: 'move_id', column: 'moveId' },
] as const;
export type Path = (typeof paths)[number];

export function parentFixture(path: Path, options: Options = {}) {
  const parentValues = [
    { id: 10n, amountUntaxed: 12, amountTotal: 12, amountTotalCc: 12 },
    { id: 20n, amountUntaxed: 5, amountTotal: 5, amountTotalCc: 5, ...options.destination },
    { id: 30n, amountUntaxed: 7, amountTotal: 7, amountTotalCc: 7 },
    { id: 40n },
  ];
  const lineValues = [
    { id: 11n, owner: 10n, amount: 12 },
    { id: 21n, owner: 20n, amount: 5 },
    { id: 31n, owner: 30n, amount: 7 },
  ];
  // Existing fixture hooks run inside the draft transaction, before commit.
  const onLineUpdate = (args: { where: Row; data?: Row }) => {
    if (options.failCompute && args.where.id === 21n) throw new Error('destination compute failed');
    if (options.failForeignKey && args.data?.accountId === 999n) {
      throw new Error('P2003 injected foreign key failure');
    }
  };
  let prisma: PrismaService;
  let snapshot: () => unknown;
  let parents: () => Row[];
  let lines: () => Row[];
  if (path.model === 'sale.order') {
    const fixture = sale.writePrisma({
      saleOrder: parentValues.map((row) => sale.orderRow(row)),
      saleOrderLine: lineValues.map(({ id, owner, amount }) =>
        sale.lineRow(id, owner, { priceUnit: amount, priceSubtotal: amount, priceTotal: amount }),
      ),
      onLineUpdate,
    });
    prisma = fixture.prisma;
    snapshot = () => fixture.state;
    parents = () => fixture.state.saleOrder;
    lines = () => fixture.state.saleOrderLine;
  } else if (path.model === 'purchase.order') {
    const fixture = purchase.writePrisma({
      purchaseOrder: parentValues.map((row) => purchase.orderRow(row)),
      purchaseOrderLine: lineValues.map(({ id, owner, amount }) =>
        purchase.lineRow(id, owner, {
          priceUnit: amount,
          priceSubtotal: amount,
          priceTotal: amount,
        }),
      ),
      onLineUpdate,
    });
    prisma = fixture.prisma;
    snapshot = () => fixture.state;
    parents = () => fixture.state.purchaseOrder;
    lines = () => fixture.state.purchaseOrderLine;
  } else {
    const fixture = account.writePrisma({
      accountMove: parentValues.map((row) =>
        account.moveRow({ ...row, moveType: 'entry', ref: `Parent ${row.id}` }),
      ),
      accountMoveLine: lineValues.map(({ id, owner, amount }) =>
        account.lineRow(id, owner, {
          debit: amount,
          balance: amount,
          amountCurrency: amount,
          ref: `Parent ${owner}`,
        }),
      ),
      onLineUpdate,
    });
    prisma = fixture.prisma;
    snapshot = () => fixture.state;
    parents = () => fixture.state.accountMove;
    lines = () => fixture.state.accountMoveLine;
  }
  return {
    snapshot,
    parents,
    lines,
    save(method: Method, ids: readonly number[], commands: readonly unknown[]) {
      return callModel(
        prisma,
        {
          model: path.model,
          method,
          args: [ids, { name: 'Header edit', [path.relation]: commands }],
          kwargs: { specification: { name: {}, amount_total: {}, [path.relation]: {} } },
        },
        7n,
      );
    },
  };
}
