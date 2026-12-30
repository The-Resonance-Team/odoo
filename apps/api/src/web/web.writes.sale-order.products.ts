import { BadRequestException } from '@nestjs/common';

import { relationDelegateOf } from './web.writes.relations.shared';

import type { WriteClient } from './web.writes';

const states = new Set(['draft', 'sent', 'sale', 'cancel']);

/** Float.convert_to_record (:175-176): SQL null/False is zero, not unknown. */
function quantityOf(value: unknown, label: string): number {
  if (value === null || value === false) return 0;
  if (value === undefined || typeof value === 'boolean' || Array.isArray(value)) {
    throw new BadRequestException(`${label}: invalid stored sales quantity`);
  }
  // String reads Prisma Decimal without depending on its private representation.
  const text = String(value);
  const number = text.trim() === '' ? NaN : Number(text);
  if (!Number.isFinite(number)) {
    throw new BadRequestException(`${label}: invalid stored sales quantity`);
  }
  return number;
}

/**
 * sale_order_line.py:1688-1700,1887-1890 at 67611077d3ee.
 * Only UPDATE product presence calls this, after display-type validation and
 * before the protected-field lock rule. Missing/corrupt data fails closed;
 * that validation is intentionally stricter, not Odoo corruption parity.
 */
export async function guardSaleLineProduct(
  tx: WriteClient,
  id: bigint,
  value: unknown,
  label: string,
): Promise<void> {
  const rows = await relationDelegateOf(tx, 'saleOrderLine', label).findMany({
    where: { id: { in: [id] } },
    select: {
      id: true,
      orderId: true,
      productId: true,
      isDownpayment: true,
      qtyInvoiced: true,
      qtyDelivered: true,
    },
  });
  const line = rows.find((row) => row.id === id);
  if (line === undefined) throw new BadRequestException(`${label}: sales line ${id} not found`);
  if (typeof line.orderId !== 'bigint' || line.orderId <= 0n) {
    throw new BadRequestException(`${label}: sales line ${id} has no valid owning order`);
  }
  if (line.productId !== null && (typeof line.productId !== 'bigint' || line.productId <= 0n)) {
    throw new BadRequestException(`${label}: invalid stored sales product`);
  }
  if (line.isDownpayment !== null && typeof line.isDownpayment !== 'boolean') {
    throw new BadRequestException(`${label}: invalid stored sales down payment flag`);
  }
  const invoiced = quantityOf(line.qtyInvoiced, label);
  const delivered = quantityOf(line.qtyDelivered, label);
  const orders = await relationDelegateOf(tx, 'saleOrder', label).findMany({
    where: { id: { in: [line.orderId] } },
    select: { id: true, state: true, locked: true },
  });
  const owner = orders.find((order) => order.id === line.orderId);
  if (typeof owner?.state !== 'string' || !states.has(owner.state)) {
    throw new BadRequestException(
      `${label}: sales line ${id} has a missing or invalid owning order state`,
    );
  }
  if (owner.locked !== null && typeof owner.locked !== 'boolean') {
    throw new BadRequestException(
      `${label}: sales line ${id} has a missing or invalid owning order lock`,
    );
  }
  // splitWriteValues has already validated many2one input with many2oneValue.
  // Keep its canonical supported id / [id, label] / empty-value normalization.
  const product =
    typeof value === 'number' ? BigInt(value) : Array.isArray(value) ? BigInt(value[0]) : null;
  if (line.productId === product) return;
  if (
    line.isDownpayment === true ||
    owner.state === 'cancel' ||
    (owner.state === 'sale' && (owner.locked === true || invoiced > 0 || delivered > 0))
  ) {
    throw new BadRequestException('You cannot modify the product of this order line.');
  }
}
