import { BadRequestException } from '@nestjs/common';

import type { WriteClient } from './web.writes';

interface OrderStateRow {
  readonly id: bigint;
  readonly state: string | null;
}

interface OrderStateDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
  }): Promise<readonly OrderStateRow[]>;
}

interface UnlinkRule {
  readonly model: string;
  readonly delegateName: string;
  readonly allowedStates: readonly string[];
  readonly message: string;
}

function orderStateDelegateOf(
  tx: WriteClient,
  model: string,
  delegateName: string,
): OrderStateDelegate {
  const delegate = tx[delegateName];
  if (delegate === undefined || delegate === null) {
    throw new BadRequestException(`${model}: Prisma delegate ${delegateName} is missing`);
  }
  return delegate as OrderStateDelegate;
}

/**
 * Reads each target's stored state in the unlink transaction before any
 * deleteMany, and rejects the whole batch if a record is missing or its state
 * is not in allowedStates. A missing/null/unknown state fails closed: Odoo's
 * behavior for such rows is not verified here.
 */
async function assertOrderStateUnlinkable(
  tx: WriteClient,
  ids: readonly bigint[],
  rule: UnlinkRule,
): Promise<void> {
  const rows = await orderStateDelegateOf(tx, rule.model, rule.delegateName).findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, state: true },
  });
  const stateById = new Map(rows.map((row) => [row.id, row.state]));
  for (const id of ids) {
    const state = stateById.get(id);
    if (state === undefined) {
      throw new BadRequestException(`${rule.model} record ${id} not found`);
    }
    if (state === null || !rule.allowedStates.includes(state)) {
      throw new BadRequestException(`${rule.message} (${rule.model} ${id})`);
    }
  }
}

/**
 * Odoo 20: sale_order.py:1491-1499, _unlink_except_draft_or_cancel.
 * Only stored 'draft' or 'cancel' orders may be deleted; 'sent' and 'sale'
 * are rejected before any deletion.
 */
export async function assertSaleOrderUnlinkable(
  tx: WriteClient,
  ids: readonly bigint[],
): Promise<void> {
  await assertOrderStateUnlinkable(tx, ids, {
    model: 'sale.order',
    delegateName: 'saleOrder',
    allowedStates: ['draft', 'cancel'],
    message:
      'You can not delete a sent quotation or a confirmed sales order. You must first cancel it.',
  });
}

/**
 * Odoo 20: purchase_order.py:476-479, _unlink_if_cancelled.
 * Only stored 'cancel' orders may be deleted; 'draft', 'sent',
 * 'to approve' and 'purchase' are rejected before any deletion.
 */
export async function assertPurchaseOrderUnlinkable(
  tx: WriteClient,
  ids: readonly bigint[],
): Promise<void> {
  await assertOrderStateUnlinkable(tx, ids, {
    model: 'purchase.order',
    delegateName: 'purchaseOrder',
    allowedStates: ['cancel'],
    message: 'In order to delete a purchase order, you must cancel it first.',
  });
}
