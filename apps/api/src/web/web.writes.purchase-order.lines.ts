import { BadRequestException } from '@nestjs/common';

import { relationDelegateOf } from './web.writes.relations.shared';

import type { WriteClient } from './web.writes';
import type { X2ManyCommand } from './web.x2many';

const displayTypes = new Set(['line_section', 'line_subsection', 'line_note']);
const orderStates = new Set(['draft', 'sent', 'to approve', 'purchase', 'cancel']);

/** Mirrors the actual deletion predicates of the ordered one2many executor. */
function deletionWhere(
  command: X2ManyCommand,
  parentIds: readonly bigint[],
): Record<string, unknown> | undefined {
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

/** Odoo False is stored as null; other missing/invalid stored types fail closed. */
function displayTypeOf(value: unknown, label: string): string | null {
  if (value === null || value === false) return null;
  if (typeof value === 'string' && displayTypes.has(value)) return value;
  throw new BadRequestException(`${label}: invalid stored purchase line display_type`);
}

/**
 * purchase_order_line.py:476-481 protects non-display lines only when their
 * current owning order is in purchase. Read inside the command transaction,
 * not from request values, outer parent ids or a cached related line state.
 * Missing/invalid rows and states are stricter validation, not proven parity.
 */
export async function guardPurchaseLineCommand(
  tx: WriteClient,
  command: X2ManyCommand,
  parentIds: readonly bigint[],
  label: string,
): Promise<void> {
  // purchase_order_line.py:446-449 applies in every order state, before write.
  if (command.type === 'update' && 'display_type' in command.values) {
    const id = BigInt(command.id);
    const rows = await relationDelegateOf(tx, 'purchaseOrderLine', label).findMany({
      where: { id: { in: [id] } },
      select: { id: true, displayType: true },
    });
    const line = rows.find((row) => row.id === id);
    if (line === undefined) {
      throw new BadRequestException(`${label}: purchase line ${id} not found`);
    }
    if (
      displayTypeOf(line.displayType, label) !== displayTypeOf(command.values.display_type, label)
    ) {
      throw new BadRequestException(
        'You cannot change the type of a purchase order line. Instead you should delete the current line and create a new line of the proper type.',
      );
    }
    return;
  }
  const where = deletionWhere(command, parentIds);
  if (where === undefined) return;
  const lines = await relationDelegateOf(tx, 'purchaseOrderLine', label).findMany({
    where,
    select: { id: true, orderId: true, displayType: true },
  });
  if (
    (command.type === 'delete' || command.type === 'unlink') &&
    !lines.some((line) => line.id === BigInt(command.id))
  ) {
    throw new BadRequestException(`${label}: purchase line ${command.id} not found`);
  }
  const owners = new Set<bigint>();
  for (const line of lines) {
    if (typeof line.id !== 'bigint' || line.id <= 0n) {
      throw new BadRequestException(`${label}: invalid stored purchase line id`);
    }
    if (typeof line.orderId !== 'bigint' || line.orderId <= 0n) {
      throw new BadRequestException(`${label}: purchase line ${line.id} has no valid owning order`);
    }
    displayTypeOf(line.displayType, label);
    owners.add(line.orderId);
  }
  if (owners.size === 0) return;
  const orders = await relationDelegateOf(tx, 'purchaseOrder', label).findMany({
    where: { id: { in: [...owners] } },
    select: { id: true, state: true },
  });
  const states = new Map(orders.map((order) => [order.id, order.state]));
  for (const line of lines) {
    const state = states.get(line.orderId as bigint);
    if (typeof state !== 'string' || !orderStates.has(state)) {
      throw new BadRequestException(
        `${label}: purchase line ${line.id} has a missing or invalid owning order state`,
      );
    }
    if (state === 'purchase' && displayTypeOf(line.displayType, label) === null) {
      throw new BadRequestException(
        `Cannot delete a purchase order line which is in state “Purchase Order”. (${label} line ${line.id})`,
      );
    }
  }
}
