/**
 * SII batch sending.
 *
 * Port of `action_l10n_es_sii_send_in_batch` and its grouping
 * (l10n_es_edi_sii/models/account_move.py:222-236).
 */
import { hasRegistrationCsv } from './requirement';
import { isSaleDocument } from './move';
import type { SiiDocumentSummary } from './state';
import type { SiiMoveType } from './types';

/** `L10N_ES_SII_MAX_BATCH_SIZE` (models/account_move.py:10). */
export const SII_MAX_BATCH_SIZE = 1000;

export interface SiiBatchMove {
  readonly id: number;
  readonly companyId: number;
  readonly moveType: SiiMoveType;
  readonly state: string;
  readonly isRequired: boolean;
  readonly documents: readonly Pick<SiiDocumentSummary, 'csv'>[];
}

/** `moves_to_process`: required and posted. */
export function filterMovesToProcess(moves: readonly SiiBatchMove[]): SiiBatchMove[] {
  return moves.filter((move) => move.isRequired && move.state === 'posted');
}

/** Splits into chunks of at most `size`, like the `range(0, len, size)` loop. */
export function batchChunks<T>(values: readonly T[], size: number = SII_MAX_BATCH_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

/**
 * `grouped(lambda m: (m.company_id, m.is_sale_document(), m._l10n_es_sii_has_registration_csv()))`,
 * then the per-group 1000-move chunks. Group order is first-seen order.
 */
export function groupMovesForSii(moves: readonly SiiBatchMove[]): SiiBatchMove[][] {
  const groups = new Map<string, SiiBatchMove[]>();
  for (const move of moves) {
    const key = [
      move.companyId,
      isSaleDocument(move.moveType) ? 'sale' : 'purchase',
      hasRegistrationCsv(move.documents) ? 'csv' : 'no-csv',
    ].join('|');
    const group = groups.get(key) ?? [];
    group.push(move);
    groups.set(key, group);
  }
  return [...groups.values()].flatMap((group) => batchChunks(group));
}
