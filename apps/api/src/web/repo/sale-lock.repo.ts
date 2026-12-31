import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';
import { inTransaction, prismaOver } from '../web.writes.engine';
import { saleWriter } from './sale-actions.repo';

export async function setOrderLock(
  prisma: PrismaService,
  userId: bigint,
  ids: bigint[],
  locked: boolean,
): Promise<void> {
  await inTransaction(prisma, async (tx) => {
    const db = prismaOver(tx);
    const actor = await saleWriter(db, userId, 'locking');
    if (!ids.length) return;
    const rows = await db.client.saleOrder.findMany({
      where: { id: { in: ids } },
      select: { id: true, companyId: true, userId: true, state: true, locked: true },
    });
    const orders = actor.authorize(ids, rows);
    orders.sort((left, right) => Number(left.id - right.id));
    await orders.reduce(async (previous, row) => {
      await previous;
      if (row.locked === locked) return;
      const result = await db.client.saleOrder.updateMany({
        where: {
          id: row.id,
          companyId: row.companyId,
          userId: row.userId,
          state: row.state,
          locked: row.locked,
        },
        data: { locked },
      });
      if (result.count !== 1)
        throw new ConflictException('Sale order changed during locking; retry the action');
    }, Promise.resolve());
  });
}
