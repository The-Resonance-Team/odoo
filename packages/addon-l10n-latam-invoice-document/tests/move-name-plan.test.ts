import { describe, expect, test } from 'bun:test';

import { computeMoveNamePlan, type MoveNameFacts } from '@odoo/addon-l10n-latam-invoice-document';

function move(overrides: Partial<MoveNameFacts> & Pick<MoveNameFacts, 'id'>): MoveNameFacts {
  return {
    useDocuments: true,
    documentTypeId: null,
    manualDocumentNumber: false,
    name: null,
    ...overrides,
  };
}

describe('account.move._compute_name LATAM grouping', () => {
  test('clears names of moves without a document type and of empty manual moves', () => {
    // account_move.py:65-81
    const plan = computeMoveNamePlan([
      move({ id: 1 }), // no type -> reset even without a name
      move({ id: 2, manualDocumentNumber: true }), // manual, empty -> reset
      move({ id: 3, manualDocumentNumber: true, name: 'FA 1' }), // manual, named -> excluded
      move({ id: 4, documentTypeId: 5 }),
      move({ id: 5, useDocuments: false }),
      move({ id: 6, name: 'FA 2' }), // no type but named -> still reset
    ]);
    // 2 is in both filters but resets once; 3 is manual yet has no type, and
    // Odoo clears every move without a type whatever its name.
    expect(plan.resetNameIds).toEqual([1, 2, 3, 6]);
    expect([...plan.groupsByDocumentType.entries()]).toEqual([
      [5, [4]],
      [null, [5]],
    ]);
  });

  test('groups the remaining moves by document type in first-seen order', () => {
    // Odoo groups because the base compute applies the first record's prefix
    // to the whole recordset (account_move.py:76-81).
    const plan = computeMoveNamePlan([
      move({ id: 10, documentTypeId: 7, name: 'FA 1' }),
      move({ id: 11, documentTypeId: 8, name: 'NC 1' }),
      move({ id: 12, documentTypeId: 7, name: 'FA 2' }),
    ]);
    expect(plan.resetNameIds).toEqual([]);
    expect([...plan.groupsByDocumentType.entries()]).toEqual([
      [7, [10, 12]],
      [8, [11]],
    ]);
  });

  test('a manual move with a name is not grouped and not reset', () => {
    const plan = computeMoveNamePlan([
      move({ id: 20, documentTypeId: 4, manualDocumentNumber: true, name: 'FA 9' }),
      move({ id: 21, documentTypeId: 3, name: 'FA 10' }),
    ]);
    expect(plan.resetNameIds).toEqual([]);
    expect([...plan.groupsByDocumentType.entries()]).toEqual([[3, [21]]]);
  });
});
