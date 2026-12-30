import { BadRequestException } from '@nestjs/common';

import { relationDelegateOf } from './web.writes.relations.shared';
import { guardSaleLineWrite } from './web.writes.sale-order.locks';
import { guardSaleLineProduct } from './web.writes.sale-order.products';

import type { WriteClient } from './web.writes';
import type { WriteContext } from './web.writes.context';
import type { X2ManyCommand } from './web.x2many';

const displayTypes = new Set(['line_section', 'line_subsection', 'line_note']);
const orderStates = new Set(['draft', 'sent', 'sale', 'cancel']);

function displayTypeOf(value: unknown, label: string): string | null {
  if (value === null || value === false) return null;
  if (typeof value === 'string' && displayTypes.has(value)) return value;
  throw new BadRequestException(`${label}: invalid stored sales line display_type`);
}

/** Targets match the immediate executor, including explicit foreign-owner ids. */
function deletionWhere(command: X2ManyCommand, parentIds: readonly bigint[]) {
  switch (command.type) {
    case 'delete':
    case 'unlink':
      return { id: { in: [BigInt(command.id)] } };
    case 'clear':
      return { orderId: { in: [...parentIds] } };
    case 'set':
      return {
        orderId: { in: [...parentIds] },
        ...(command.ids.length > 0 ? { id: { notIn: command.ids.map(BigInt) } } : {}),
      };
    default:
      return undefined;
  }
}

/** Float.convert_to_record returns 0 for SQL null/False. No epsilon comparison. */
function storedFloat(value: unknown, label: string): number {
  if (value === null || value === false) return 0;
  if (value === undefined || typeof value === 'boolean' || Array.isArray(value)) {
    throw new BadRequestException(`${label}: invalid stored sales quantity`);
  }
  // String also reads Prisma Decimal without assuming its implementation.
  const text = String(value);
  const number = text.trim() === '' ? NaN : Number(text);
  if (!Number.isFinite(number)) {
    throw new BadRequestException(`${label}: invalid stored sales quantity`);
  }
  return number;
}

function analyticExemption(line: Record<string, unknown>, label: string): boolean {
  if (storedFloat(line.productUomQty, label) !== 0) return false;
  const analytics = line.accountAnalyticLineSales;
  if (!Array.isArray(analytics)) {
    throw new BadRequestException(`${label}: invalid stored sales analytic links`);
  }
  if (analytics.length !== 1) return false;
  const analytic: unknown = analytics[0]?.accountAnalyticLine;
  if (analytic === null || typeof analytic !== 'object' || !('unitAmount' in analytic)) {
    throw new BadRequestException(`${label}: invalid stored sales analytic row`);
  }
  return storedFloat(analytic.unitAmount, label) === storedFloat(line.qtyDelivered, label);
}

/**
 * Pinned sale_order_line.py:1869-1890 and :1979-2014, parent-command path only.
 * Stored owner state replaces the stored-related line state (:68-70).
 * Missing/corrupt rows fail closed: this validation is stricter, not parity.
 */
export async function guardSaleLineCommand(
  tx: WriteClient,
  command: X2ManyCommand,
  parentIds: readonly bigint[],
  label: string,
  context?: WriteContext,
): Promise<void> {
  const target = relationDelegateOf(tx, 'saleOrderLine', label);
  if (command.type === 'update' && 'display_type' in command.values) {
    const id = BigInt(command.id);
    const rows = await target.findMany({
      where: { id: { in: [id] } },
      select: { id: true, displayType: true },
    });
    const line = rows.find((row) => row.id === id);
    if (line === undefined) throw new BadRequestException(`${label}: sales line ${id} not found`);
    const oldType = displayTypeOf(line.displayType, label);
    const newType = displayTypeOf(command.values.display_type, label);
    if (oldType !== newType && !(oldType === 'line_subsection' && newType === 'line_section')) {
      throw new BadRequestException(
        'You cannot change the type of a sale order line. Instead you should delete the current line and create a new line of the proper type.',
      );
    }
  }
  if (command.type === 'update') {
    if ('product_id' in command.values) {
      await guardSaleLineProduct(tx, BigInt(command.id), command.values.product_id, label);
    }
    await guardSaleLineWrite(tx, BigInt(command.id), command.values, label);
  }
  const where = deletionWhere(command, parentIds);
  if (where === undefined) return;
  const lines = await target.findMany({
    where,
    select: {
      id: true,
      orderId: true,
      displayType: true,
      isDownpayment: true,
      productUomQty: true,
      qtyDelivered: true,
      saleOrderLineInvoices: { select: { invoiceLineId: true } },
      accountAnalyticLineSales: {
        select: { accountAnalyticLine: { select: { unitAmount: true } } },
      },
    },
  });
  if (
    (command.type === 'delete' || command.type === 'unlink') &&
    !lines.some((line) => line.id === BigInt(command.id))
  ) {
    throw new BadRequestException(`${label}: sales line ${command.id} not found`);
  }
  const owners = new Set<bigint>();
  for (const line of lines) {
    if (typeof line.id !== 'bigint' || line.id <= 0n) {
      throw new BadRequestException(`${label}: invalid stored sales line id`);
    }
    if (typeof line.orderId !== 'bigint' || line.orderId <= 0n) {
      throw new BadRequestException(`${label}: sales line ${line.id} has no valid owning order`);
    }
    displayTypeOf(line.displayType, label);
    owners.add(line.orderId);
  }
  if (owners.size === 0) return;
  const orders = await relationDelegateOf(tx, 'saleOrder', label).findMany({
    where: { id: { in: [...owners] } },
    select: { id: true, state: true },
  });
  const states = new Map(orders.map((order) => [order.id, order.state]));
  for (const line of lines) {
    const state = states.get(line.orderId as bigint);
    if (typeof state !== 'string' || !orderStates.has(state)) {
      throw new BadRequestException(
        `${label}: sales line ${line.id} has a missing or invalid owning order state`,
      );
    }
    if (state !== 'sale' || displayTypeOf(line.displayType, label) !== null) continue;
    if (line.isDownpayment !== null && typeof line.isDownpayment !== 'boolean') {
      throw new BadRequestException(`${label}: invalid stored sales down payment flag`);
    }
    if (!Array.isArray(line.saleOrderLineInvoices)) {
      throw new BadRequestException(`${label}: invalid stored sales invoice links`);
    }
    if (line.isDownpayment === true && line.saleOrderLineInvoices.length === 0) continue;
    if (context?.fromServicesAndMaterial === true && analyticExemption(line, label)) continue;
    throw new BadRequestException(
      `Once a sales order is confirmed, you can't remove one of its lines (we need to track if something gets invoiced or delivered). Set the quantity to 0 instead. (${label} line ${line.id})`,
    );
  }
}
