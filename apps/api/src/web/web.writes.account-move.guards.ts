import { BadRequestException } from '@nestjs/common';
import { checkMoveEdit, type MoveState } from '@odoo/addon-account';

import type { WriteClient } from './web.writes';
import type { X2ManyCommand } from './web.x2many';

interface MoveStateRow {
  readonly id: bigint;
  readonly state: MoveState;
}

interface MoveStateDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
  }): Promise<readonly MoveStateRow[]>;
}

interface LineParentRow {
  readonly id: bigint;
  readonly moveId: bigint | null;
}

interface LineParentDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
  }): Promise<readonly LineParentRow[]>;
}

function moveDelegateOf(tx: WriteClient): MoveStateDelegate {
  const delegate = tx.accountMove;
  if (delegate === undefined || delegate === null) {
    throw new BadRequestException('account.move: Prisma delegate accountMove is missing');
  }
  return delegate as MoveStateDelegate;
}

/** Fails closed when a written move is missing or its ADR 0016 policy rejects the edit. */
export async function assertAccountMoveEditable(
  tx: WriteClient,
  ids: readonly bigint[],
  changedFields: readonly string[],
): Promise<void> {
  const rows = await moveDelegateOf(tx).findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, state: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row.state]));
  for (const id of ids) {
    const state = byId.get(id);
    if (state === undefined) {
      throw new BadRequestException(`account.move record ${id} not found`);
    }
    const decision = checkMoveEdit({ state, changedFields });
    if (!decision.editable) {
      throw new BadRequestException(`${decision.reason}: account.move ${id} cannot be modified`);
    }
  }
}

/** Fails closed when an unlinked move is missing or posted/cancelled (ADR 0016). */
export async function assertAccountMoveUnlinkable(
  tx: WriteClient,
  ids: readonly bigint[],
): Promise<void> {
  const rows = await moveDelegateOf(tx).findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, state: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row.state]));
  for (const id of ids) {
    const state = byId.get(id);
    if (state === undefined) {
      throw new BadRequestException(`account.move record ${id} not found`);
    }
    const decision = checkMoveEdit({ state, changedFields: ['unlink'] });
    if (!decision.editable) {
      throw new BadRequestException(`${decision.reason}: account.move ${id} cannot be deleted`);
    }
  }
}

/** Comodel ids referenced by a command that mutates or reparents existing lines. */
function referencedLineIds(command: X2ManyCommand): bigint[] {
  switch (command.type) {
    case 'update':
    case 'delete':
    case 'unlink':
    case 'link':
      return [BigInt(command.id)];
    case 'set':
      return command.ids.map((id) => BigInt(id));
    default:
      return [];
  }
}

/**
 * Guards every line_ids command against modifying, deleting or reparenting a
 * line whose OLD parent move is posted or cancelled, even when the requested
 * new parent is a draft. Missing line or parent rows fail closed.
 */
export async function guardAccountMoveLineCommand(
  tx: WriteClient,
  command: X2ManyCommand,
  _parentIds: readonly bigint[],
  label: string,
): Promise<void> {
  const ids = referencedLineIds(command);
  if (ids.length === 0) return;
  const lineDelegate = tx.accountMoveLine;
  if (lineDelegate === undefined || lineDelegate === null) {
    throw new BadRequestException(`${label}: Prisma delegate accountMoveLine is missing`);
  }
  const lines = await (lineDelegate as LineParentDelegate).findMany({
    where: { id: { in: ids } },
    select: { id: true, moveId: true },
  });
  const byId = new Map(lines.map((row) => [row.id, row.moveId]));
  for (const id of ids) {
    if (!byId.has(id)) {
      throw new BadRequestException(`${label}: line ${id} is not present in this database`);
    }
  }
  const oldParents = [...new Set([...byId.values()].filter((id): id is bigint => id !== null))];
  if (oldParents.length === 0) return;
  const moves = await moveDelegateOf(tx).findMany({
    where: { id: { in: oldParents } },
    select: { id: true, state: true },
  });
  const stateById = new Map(moves.map((row) => [row.id, row.state]));
  for (const parentId of oldParents) {
    const state = stateById.get(parentId);
    if (state === undefined) {
      throw new BadRequestException(
        `${label}: parent account.move ${parentId} is not present in this database`,
      );
    }
    const decision = checkMoveEdit({ state, changedFields: [label] });
    if (!decision.editable) {
      throw new BadRequestException(
        `${decision.reason}: ${label} cannot modify line of account.move ${parentId}`,
      );
    }
  }
}
