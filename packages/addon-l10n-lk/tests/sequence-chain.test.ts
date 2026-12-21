import { describe, expect, test } from 'bun:test';

import {
  lkIsEndOfSeqChain,
  lkSequenceFormatParam,
  type LkChainSequence,
} from '@odoo/addon-l10n-lk';

const record = (name: string, sequenceNumber: number): LkChainSequence => {
  const param = lkSequenceFormatParam(name);
  if (!param) throw new Error(`not an LK name: ${name}`);
  return { sequenceNumber, format: param.format, values: param.values };
};

const alwaysLast = (): boolean => true;

describe('lkIsEndOfSeqChain (l10n_lk account_move.py)', () => {
  test('consecutive sequences across months form one batch', () => {
    // Odoo test_sequence_chain_integrity: inv2 + inv3 are consecutive
    const records = [record('26JUN_BRN01_00002', 2), record('26JUN_BRN01_00003', 3)];
    expect(lkIsEndOfSeqChain(records, alwaysLast)).toBe(true);
  });

  test('a gap in the batch is not the end of the chain', () => {
    // Odoo test_sequence_chain_integrity: inv1 + inv3
    const records = [record('26MAY_BRN01_00001', 1), record('26JUN_BRN01_00003', 3)];
    expect(lkIsEndOfSeqChain(records, alwaysLast)).toBe(false);
  });

  test('the highest record must be last in the database chain', () => {
    // Odoo test_sequence_chain_integrity: inv1 + inv2, where inv3 exists later
    const records = [record('26MAY_BRN01_00001', 1), record('26JUN_BRN01_00002', 2)];
    expect(lkIsEndOfSeqChain(records, () => false)).toBe(false);
    expect(lkIsEndOfSeqChain(records, alwaysLast)).toBe(true);
  });

  test('each journal code is its own batch', () => {
    // Odoo test_sequence_chain_integrity: BRN01 and BANK2 batches are independent
    const records = [
      record('26JUN_BRN01_00002', 2),
      record('26JUN_BRN01_00003', 3),
      record('26MAY_BANK2_00001', 1),
    ];
    const seen: number[] = [];
    const isLast = (entry: LkChainSequence): boolean => {
      seen.push(entry.sequenceNumber);
      return true;
    };
    expect(lkIsEndOfSeqChain(records, isLast)).toBe(true);
    expect(seen.sort((a, b) => a - b)).toEqual([1, 3]);
  });

  test('input order does not change consecutiveness', () => {
    const records = [
      record('26JUN_BRN01_00003', 3),
      record('26MAY_BRN01_00001', 1),
      record('26JUN_BRN01_00002', 2),
    ];
    expect(lkIsEndOfSeqChain(records, alwaysLast)).toBe(true);
  });

  test('an empty batch is trivially the end of its chain', () => {
    expect(lkIsEndOfSeqChain([], alwaysLast)).toBe(true);
  });
});
