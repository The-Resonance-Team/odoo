import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
} from '@nestjs/common';
import type { PrismaService } from '@odoo/pkg-db';
import { transitionInvoicing } from './repo/sale-invoicing.repo';
import { idList } from './web.writes.values';

export async function changeInvoicing(
  prisma: PrismaService,
  userId: bigint | undefined,
  args: readonly unknown[],
  close: boolean,
): Promise<false> {
  if (userId === undefined)
    throw new ForbiddenException('write access requires an authenticated session');
  if (args.length !== 1) throw new BadRequestException('Expected one list of sale order ids');
  const ids = idList(args[0]);
  try {
    await transitionInvoicing(prisma, userId, ids, close);
  } catch (error) {
    if (error instanceof HttpException) throw error;
    throw new InternalServerErrorException('Could not update sale order invoicing');
  }
  return false;
}
