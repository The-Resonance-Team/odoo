// Pure port of the Sri Lanka sequence-chain grouping.
// Source: odoo-old/addons/l10n_lk/models/account_move.py:248-291
// (_is_end_of_seq_chain override). The database lookup of
// _is_last_from_seq_chain (account_move.py:228-246) stays with the caller and
// enters as a callback.

/**
 * One LK-sequenced move, already parsed into its sequence format and values
 * (lkSequenceFormatParam) plus its stored sequence_number. `values` includes
 * `seq`, exactly like Odoo's format_values before the override pops it.
 */
export interface LkChainSequence {
  readonly sequenceNumber: number;
  readonly format: string;
  readonly values: Readonly<Record<string, string | number>>;
}

/**
 * _is_end_of_seq_chain (account_move.py:248-291) for the LK records of a
 * batch: records are grouped by (format, {journal_code}) rather than by the
 * full format values, so invoices from different months share a batch. Each
 * batch's sequence numbers must be consecutive, and its highest-numbered
 * record must be last in the database chain.
 *
 * The override first checks the non-LK records with super(); that result is
 * the caller's precondition here (only LK records are passed). When no record
 * is LK-sequenced, Odoo calls super() for everything, so the caller decides
 * that case.
 */
export function lkIsEndOfSeqChain(
  records: readonly LkChainSequence[],
  isLastFromSeqChain: (record: LkChainSequence) => boolean,
): boolean {
  const batched = new Map<string, { lastRec: LkChainSequence; seqList: number[] }>();
  for (const record of records) {
    const values: Record<string, string | number> = { ...record.values };
    const seq = Number(values.seq);
    delete values.seq;
    const key = JSON.stringify([record.format, { journal_code: values.journal_code ?? null }]);
    let batch = batched.get(key);
    if (!batch) {
      batch = { lastRec: record, seqList: [] };
      batched.set(key, batch);
    }
    batch.seqList.push(seq);
    if (batch.lastRec.sequenceNumber <= record.sequenceNumber) {
      batch.lastRec = record;
    }
  }
  for (const batch of batched.values()) {
    const seqList = batch.seqList;
    if (Math.max(...seqList) - Math.min(...seqList) !== seqList.length - 1) {
      return false;
    }
    if (!isLastFromSeqChain(batch.lastRec)) {
      return false;
    }
  }
  return true;
}
