import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
} from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';
import { transitionInvoicing } from './repo/sale-invoicing.repo';
import { setOrderLock } from './repo/sale-lock.repo';
import { idList } from './web.writes.values';

export async function runSaleAction(
  prisma: PrismaService,
  userId: bigint | undefined,
  args: readonly unknown[],
  method: 'action_lock' | 'action_unlock' | 'action_close_invoicing' | 'action_reopen_order',
): Promise<false> {
  if (userId === undefined)
    throw new ForbiddenException('write access requires an authenticated session');
  if (args.length !== 1) throw new BadRequestException('Expected one list of sale order ids');
  const ids = idList(args[0]);
  const locking = method === 'action_lock' || method === 'action_unlock';
  try {
    if (locking) await setOrderLock(prisma, userId, ids, method === 'action_lock');
    else await transitionInvoicing(prisma, userId, ids, method === 'action_close_invoicing');
  } catch (error) {
    if (error instanceof HttpException) throw error;
    throw new InternalServerErrorException(
      locking ? 'Could not update sale order lock' : 'Could not update sale order invoicing',
    );
  }
  return false;
}
