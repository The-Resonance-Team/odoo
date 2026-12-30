import { BadRequestException } from '@nestjs/common';

import type { WriteClient } from './web.writes';
import type { X2ManyCommand } from './web.x2many';

/** Odoo 20 note/section display types have zero balance (account_move_line.py:841-845). */
const NOTE_TYPES = new Set(['line_section', 'line_subsection', 'line_note']);

interface StoredAmountRow {
  readonly id: bigint;
  readonly debit: unknown;
  readonly credit: unknown;
  readonly balance: unknown;
  readonly displayType: string | null;
}

interface StoredAmountDelegate {
  findMany(args: {
    readonly where: Record<string, unknown>;
    readonly select: Record<string, unknown>;
  }): Promise<readonly StoredAmountRow[]>;
}

function numberOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/**
 * Normalizes a stored line amount using the same Number(value) pattern as
 * syncAccountMoveAmounts: Prisma Decimal objects (runtime.Decimal with
 * toNumber/valueOf), numeric strings and finite numbers. SQL NULL is zero;
 * malformed stored values fail closed instead of becoming a silent zero.
 */
export function storedAmountNumber(value: unknown, label: string): number {
  if (value === null || value === undefined) return 0;
  const numericShape =
    typeof value === 'number' ||
    (typeof value === 'string' && value.trim() !== '') ||
    (typeof value === 'object' && typeof (value as { toNumber?: unknown }).toNumber === 'function');
  if (!numericShape) {
    throw new BadRequestException(`${label}: stored amount is not a numeric value`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new BadRequestException(`${label}: stored amount is not finite`);
  }
  return parsed;
}

/**
 * Rejects ambiguous or unsupported amount combinations before SQL. Odoo's
 * _inverse_debit / _inverse_credit (account_move_line.py:1800-1814) clears the
 * opposite side when one is set; accepting both nonzero sides or a balance
 * that disagrees with debit - credit would be a silent guess. Negative debit or
 * credit requires storno accounting, which is not served here.
 */
export function validateLineCommandValues(
  data: Record<string, unknown>,
  _values: Record<string, unknown>,
  label: string,
): void {
  const hasBalance = 'balance' in data;
  const hasDebit = 'debit' in data;
  const hasCredit = 'credit' in data;
  const balance = numberOrZero(data.balance);
  const debit = numberOrZero(data.debit);
  const credit = numberOrZero(data.credit);
  if ((hasDebit && debit < 0) || (hasCredit && credit < 0)) {
    throw new BadRequestException(`${label}: negative debit or credit is not supported`);
  }
  if (hasDebit && hasCredit && debit !== 0 && credit !== 0) {
    throw new BadRequestException(
      `${label}: debit and credit cannot both be nonzero in one command`,
    );
  }
  if (hasBalance && (hasDebit || hasCredit) && Math.abs(balance - (debit - credit)) > 1e-9) {
    throw new BadRequestException(`${label}: balance disagrees with debit - credit`);
  }
}

/**
 * Resolves the amount intent of one CREATE(0)/UPDATE(1) command into canonical
 * debit, credit and balance columns, so later stored-compute sync cannot
 * overwrite an explicit command value by preferring a nonzero stored balance.
 * Odoo 20: account_move_line.py:841-860 (_compute_balance,
 * _compute_debit_credit) and :1800-1814 (_inverse_debit, _inverse_credit).
 * Writes only the canonical columns when at least one amount was in the
 * command; otherwise leaves stored amounts untouched.
 */
export async function resolveLineCommandAmounts(
  tx: WriteClient,
  command: X2ManyCommand,
  data: Record<string, unknown>,
  label: string,
): Promise<Record<string, unknown>> {
  if (command.type !== 'create' && command.type !== 'update') return data;
  const hasBalance = 'balance' in data;
  const hasDebit = 'debit' in data;
  const hasCredit = 'credit' in data;
  if (!hasBalance && !hasDebit && !hasCredit) return data;

  let existing: StoredAmountRow | undefined;
  if (command.type === 'update') {
    const delegate = tx.accountMoveLine as StoredAmountDelegate | undefined;
    if (delegate === undefined || delegate === null) {
      throw new BadRequestException(`${label}: Prisma delegate accountMoveLine is missing`);
    }
    const rows = await delegate.findMany({
      where: { id: BigInt(command.id) },
      select: { id: true, debit: true, credit: true, balance: true, displayType: true },
    });
    existing = rows[0];
    if (existing === undefined) {
      throw new BadRequestException(`${label}: line ${command.id} is not present in this database`);
    }
  }

  const debit = numberOrZero(data.debit);
  const credit = numberOrZero(data.credit);
  const balance = numberOrZero(data.balance);
  let intended: number;
  if (hasBalance) {
    intended = balance;
  } else if (hasDebit && hasCredit) {
    intended = debit - credit;
  } else if (hasDebit) {
    intended = debit !== 0 ? debit : -storedAmountNumber(existing?.credit, label);
  } else {
    intended = credit !== 0 ? -credit : storedAmountNumber(existing?.debit, label);
  }

  const displayType =
    typeof data.displayType === 'string' ? data.displayType : (existing?.displayType ?? 'product');
  if (NOTE_TYPES.has(displayType)) {
    if (intended !== 0) {
      throw new BadRequestException(
        `${label}: note and section lines cannot carry a nonzero amount`,
      );
    }
    return { ...data, balance: 0, debit: 0, credit: 0 };
  }
  return {
    ...data,
    balance: intended,
    debit: intended > 0 ? intended : 0,
    credit: intended < 0 ? -intended : 0,
  };
}
