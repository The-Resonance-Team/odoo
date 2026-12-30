import { BadRequestException } from '@nestjs/common';

import type { WriteClient } from './web.writes';

interface JournalRow {
  readonly id: bigint;
  readonly companyId: bigint;
  readonly currencyId: bigint | null;
  readonly company: { readonly currencyId: bigint | null } | null;
}

interface JournalDelegate {
  findUnique(args: {
    readonly where: { readonly id: bigint };
    readonly select: Record<string, unknown>;
  }): Promise<JournalRow | null>;
}

export function idOf(value: unknown): bigint | null {
  if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) return BigInt(value);
  if (
    Array.isArray(value) &&
    typeof value[0] === 'number' &&
    Number.isSafeInteger(value[0]) &&
    value[0] > 0
  ) {
    return BigInt(value[0]);
  }
  return null;
}

/**
 * Derives company_id and currency_id from the stored account.journal row only
 * (account_move.py:934-943 _compute_company_id, :1154-1164
 * _compute_currency_id: journal currency or journal company currency).
 * Never invents an id: create fails 400 when the journal or the currency is
 * absent, and default_get tolerates missing references.
 */
export async function journalDerivedValues(
  tx: WriteClient,
  values: Record<string, unknown>,
  mode: 'create' | 'default_get' | 'write',
): Promise<Record<string, unknown>> {
  const journalId = idOf(values.journal_id);
  if (journalId === null) return {};
  const delegate = tx.accountJournal;
  if (delegate === undefined || delegate === null) {
    throw new Error('Prisma delegate accountJournal is missing');
  }
  const journal = await (delegate as JournalDelegate).findUnique({
    where: { id: journalId },
    select: {
      id: true,
      companyId: true,
      currencyId: true,
      company: { select: { currencyId: true } },
    },
  });
  if (journal === null) {
    if (mode === 'create' || mode === 'write') {
      throw new BadRequestException(
        `account.move.journal_id: journal ${journalId} is not present in this database`,
      );
    }
    return {};
  }
  const currencyId = journal.currencyId ?? journal.company?.currencyId ?? null;
  if (currencyId === null && mode !== 'default_get') {
    throw new BadRequestException(
      `account.move.currency_id: journal ${journalId} has no journal or company currency`,
    );
  }
  if ('company_id' in values) {
    const explicit = idOf(values.company_id);
    if (explicit === null || explicit !== journal.companyId) {
      throw new BadRequestException(
        `account.move.company_id disagrees with journal ${journalId}'s company`,
      );
    }
  }
  if ('currency_id' in values) {
    const explicit = idOf(values.currency_id);
    if (explicit === null || explicit !== currencyId) {
      throw new BadRequestException(
        `account.move.currency_id disagrees with journal ${journalId}'s currency`,
      );
    }
  }
  const derived: Record<string, unknown> = {};
  if (!('company_id' in values)) derived.companyId = journal.companyId;
  if (!('currency_id' in values) && currencyId !== null) derived.currencyId = currencyId;
  return derived;
}
