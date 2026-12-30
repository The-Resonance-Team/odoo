import { BadRequestException } from '@nestjs/common';

import type { RelationCommandOverrides } from './web.writes.relations.shared';
import type { WriteClient } from './web.writes';

interface MoveRelatedRow {
  readonly id: bigint;
  readonly date: Date | null;
  readonly journalId: bigint;
  readonly companyId: bigint | null;
  readonly currencyId: bigint | null;
  readonly invoiceDate: Date | null;
  readonly ref: string | null;
  readonly name: string | null;
  readonly state: string;
  readonly company: { readonly currencyId: bigint | null } | null;
}

interface LineRelatedRow {
  readonly id: bigint;
  readonly moveId: bigint | null;
  readonly date: Date | null;
  readonly journalId: bigint | null;
  readonly companyId: bigint | null;
  readonly companyCurrencyId: bigint | null;
  readonly currencyId: bigint | null;
  readonly moveName: string | null;
  readonly parentState: string | null;
  readonly invoiceDate: Date | null;
  readonly ref: string | null;
}

interface MoveRelatedDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
  }): Promise<readonly MoveRelatedRow[]>;
}

interface LineRelatedDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
  }): Promise<readonly LineRelatedRow[]>;
  update(args: {
    readonly where: Record<string, unknown>;
    readonly data: Record<string, unknown>;
  }): Promise<unknown>;
}

function sameValue(left: unknown, right: unknown): boolean {
  if (left instanceof Date && right instanceof Date) return left.getTime() === right.getTime();
  return left === right;
}

const LINE_SELECT = {
  id: true,
  moveId: true,
  date: true,
  journalId: true,
  companyId: true,
  companyCurrencyId: true,
  currencyId: true,
  moveName: true,
  parentState: true,
  invoiceDate: true,
  ref: true,
} as const;

/**
 * Refreshes the stored parent-related columns of existing account.move.line
 * rows after a header edit or reparenting. Odoo 20 related stored fields
 * (account_move_line.py:48-98): journal_id, company_id, company_currency_id,
 * move_name, parent_state, date, invoice_date and ref. Line currency_id is the
 * computed currency from the parent move (account_move_line.py:643-651);
 * amount_currency conversion is intentionally not performed.
 *
 * Command overrides on a line take precedence for the writable related columns
 * (date, ref), while readonly parent-derived columns always follow the move.
 * A missing parent move or a parent without currency id fails closed with 400.
 */
export async function refreshAccountMoveLineRelated(
  tx: WriteClient,
  moveIds: readonly bigint[],
  overrides?: RelationCommandOverrides,
): Promise<void> {
  if (moveIds.length === 0) return;
  const moveDelegate = tx.accountMove as MoveRelatedDelegate | undefined;
  const lineDelegate = tx.accountMoveLine as LineRelatedDelegate | undefined;
  if (moveDelegate === undefined || moveDelegate === null) {
    throw new BadRequestException('account.move: Prisma delegate accountMove is missing');
  }
  if (lineDelegate === undefined || lineDelegate === null) {
    throw new BadRequestException('account.move: Prisma delegate accountMoveLine is missing');
  }
  const moves = await moveDelegate.findMany({
    where: { id: { in: [...moveIds] } },
    select: {
      id: true,
      date: true,
      journalId: true,
      companyId: true,
      currencyId: true,
      invoiceDate: true,
      ref: true,
      name: true,
      state: true,
      company: { select: { currencyId: true } },
    },
  });
  const byId = new Map<bigint, MoveRelatedRow>();
  for (const move of moves) byId.set(move.id, move);
  for (const id of moveIds) {
    if (!byId.has(id)) {
      throw new BadRequestException(`account.move: parent move ${id} is not present`);
    }
  }
  const lines = await lineDelegate.findMany({
    where: { moveId: { in: [...moveIds] } },
    select: LINE_SELECT,
  });
  const updates: { readonly id: bigint; readonly data: Record<string, unknown> }[] = [];
  for (const line of lines) {
    const move = line.moveId === null ? undefined : byId.get(line.moveId);
    if (move === undefined) continue;
    if (move.currencyId === null || move.currencyId === undefined) {
      throw new BadRequestException(
        `account.move.line: parent account.move ${move.id} has no currency_id`,
      );
    }
    const parentValues: Record<string, unknown> = {
      date: move.date,
      journalId: move.journalId,
      companyId: move.companyId,
      companyCurrencyId: move.company?.currencyId ?? null,
      currencyId: move.currencyId,
      moveName: move.name,
      parentState: move.state,
      invoiceDate: move.invoiceDate,
      ref: move.ref,
    };
    const skipped = overrides?.get(line.id);
    const data: Record<string, unknown> = {};
    for (const [column, value] of Object.entries(parentValues)) {
      if (skipped?.has(column) === true) continue;
      if (!sameValue(line[column as keyof LineRelatedRow], value)) data[column] = value;
    }
    if (Object.keys(data).length > 0) updates.push({ id: line.id, data });
  }
  await updates.reduce(
    (step, update) =>
      step.then(async () => {
        await lineDelegate.update({ where: { id: update.id }, data: update.data });
      }),
    Promise.resolve<void>(undefined),
  );
}
