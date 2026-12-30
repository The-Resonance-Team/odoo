import { BadRequestException } from '@nestjs/common';

import { relationDelegateOf } from './web.writes.relations.shared';

import type { WriteClient } from './web.writes';
import type { X2ManyCommand } from './web.x2many';

const protectedFields = new Set([
  'product_id',
  'name',
  'price_unit',
  'product_uom_qty',
  'discount',
  'order_id',
]);

type Line = { readonly id: bigint } & Record<string, unknown>;

async function storedLines(tx: WriteClient, ids: readonly bigint[], label: string) {
  const lines = await relationDelegateOf(tx, 'saleOrderLine', label).findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, orderId: true, isDownpayment: true },
  });
  for (const id of ids) {
    if (!lines.some((line) => line.id === id)) {
      throw new BadRequestException(`${label}: sales line ${id} not found`);
    }
  }
  for (const line of lines) {
    if (typeof line.orderId !== 'bigint' || line.orderId <= 0n) {
      throw new BadRequestException(`${label}: sales line ${line.id} has no valid owning order`);
    }
  }
  return lines;
}

/** sale_order_line.py:1910-1957. Presence, not value changes, is the predicate. */
async function assertWritable(
  tx: WriteClient,
  lines: readonly Line[],
  fields: readonly string[],
  label: string,
): Promise<void> {
  if (lines.length === 0) return;
  const orders = await relationDelegateOf(tx, 'saleOrder', label).findMany({
    where: { id: { in: [...new Set(lines.map((line) => line.orderId))] } },
    select: { id: true, locked: true },
  });
  const locks = new Map(orders.map((order) => [order.id, order.locked]));
  let locked = false;
  for (const line of lines) {
    const flag = locks.get(line.orderId as bigint);
    // Boolean.convert_to_record maps SQL null to false; missing/corrupt data fails closed.
    if (flag !== null && typeof flag !== 'boolean') {
      throw new BadRequestException(
        `${label}: sales line ${line.id} has a missing or invalid owning order lock`,
      );
    }
    locked ||= flag === true;
  }
  if (!locked) return;
  let modified = [...fields];
  if (modified.includes('name')) {
    for (const line of lines) {
      if (line.isDownpayment !== null && typeof line.isDownpayment !== 'boolean') {
        throw new BadRequestException(`${label}: invalid stored sales down payment flag`);
      }
    }
    if (lines.every((line) => line.isDownpayment === true)) {
      modified = modified.filter((field) => field !== 'name');
    }
  }
  if (modified.length > 0) {
    throw new BadRequestException(
      `It is forbidden to modify the following fields in a locked order:\n${modified.join('\n')}`,
    );
  }
}

export async function guardSaleLineWrite(
  tx: WriteClient,
  id: bigint,
  values: Readonly<Record<string, unknown>>,
  label: string,
): Promise<void> {
  const fields = Object.keys(values).filter((field) => protectedFields.has(field));
  if (fields.length === 0) return;
  await assertWritable(tx, await storedLines(tx, [id], label), fields, label);
}

/**
 * LINK flush excludes retained rows (:1076); ordinary SET assigns all ids (:1116).
 * fields.py:1994-2034 invokes write even for same-value inverse assignments.
 * Runs at each immediate parent visit, not Odoo's deferred last-parent batch.
 */
export async function resolveSaleLineLinks(
  tx: WriteClient,
  ids: readonly bigint[],
  parentId: bigint,
  command: X2ManyCommand,
  label: string,
): Promise<readonly bigint[]> {
  const lines = await storedLines(tx, ids, label);
  const written =
    command.type === 'link' ? lines.filter((line) => line.orderId !== parentId) : lines;
  await assertWritable(tx, written, ['order_id'], label);
  return written.map((line) => line.id);
}
