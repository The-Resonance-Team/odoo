import { describe, expect, test } from 'bun:test';

import {
  attachHsnToReversalCommands,
  gstSessionTagPlan,
  l10nInStateForMove,
  needsL10nInState,
  type ClosingMoveLine,
  type ReversalCommand,
} from '@odoo/addon-l10n-in-pos';

describe('gstSessionTagPlan (pos_session.py:53-61)', () => {
  test('only GST sessions with moves are tagged; moves are unioned and deduplicated', () => {
    const plan = gstSessionTagPlan([
      { id: 1, gstRegistrationType: 'regular', saleMoveIds: [10, 11], refundMoveIds: [12] },
      { id: 2, gstRegistrationType: null, saleMoveIds: [13], refundMoveIds: [] },
      { id: 3, gstRegistrationType: 'regular', saleMoveIds: [], refundMoveIds: [] },
      { id: 4, gstRegistrationType: 'composition', saleMoveIds: [11], refundMoveIds: [14] },
    ]);
    expect(plan.gstSessionIds).toEqual([1, 4]);
    expect(plan.moveIds).toEqual([10, 11, 12, 14]);
  });

  test('all sale moves come before all refund moves (recordset union order)', () => {
    const plan = gstSessionTagPlan([
      { id: 1, gstRegistrationType: 'regular', saleMoveIds: [], refundMoveIds: [20] },
      { id: 2, gstRegistrationType: 'regular', saleMoveIds: [21], refundMoveIds: [] },
    ]);
    expect(plan.moveIds).toEqual([21, 20]);
  });

  test('no GST session gives an empty plan', () => {
    expect(
      gstSessionTagPlan([{ id: 1, gstRegistrationType: '', saleMoveIds: [1], refundMoveIds: [] }]),
    ).toEqual({ gstSessionIds: [], moveIds: [] });
  });
});

describe('attachHsnToReversalCommands (pos_session.py:30-51)', () => {
  const closingLine = (values: Partial<ClosingMoveLine> = {}): ClosingMoveLine => ({
    displayType: 'product',
    accountId: 100,
    productId: 7,
    taxIds: [1, 2],
    l10nInHsnCode: '1111',
    productUomId: 3,
    ...values,
  });
  const command = (vals: Partial<ReversalCommand[2]> = {}): ReversalCommand => [
    0,
    0,
    { account_id: 100, product_id: 7, tax_ids: [[6, 0, [1, 2]]], ...vals },
  ];

  test('a matching product line copies HSN and UoM, the tax set is order-insensitive', () => {
    const result = attachHsnToReversalCommands(
      [command()],
      [closingLine({ taxIds: [2, 1] })],
      'regular',
    );
    expect(result[0]?.[2]).toEqual({
      account_id: 100,
      product_id: 7,
      tax_ids: [[6, 0, [1, 2]]],
      l10n_in_hsn_code: '1111',
      product_uom_id: 3,
    });
    expect(result[0]?.[0]).toBe(0);
    expect(result[0]?.[1]).toBe(0);
  });

  test('a different account, product or tax set does not match', () => {
    for (const line of [
      closingLine({ accountId: 101 }),
      closingLine({ productId: 8 }),
      closingLine({ taxIds: [1] }),
    ]) {
      const original = command();
      expect(attachHsnToReversalCommands([original], [line], 'regular')[0]).toBe(original);
    }
  });

  test('a no-product command matches a no-product line', () => {
    const result = attachHsnToReversalCommands(
      [command({ product_id: undefined })],
      [closingLine({ productId: null })],
      'regular',
    );
    expect(result[0]?.[2]['l10n_in_hsn_code']).toBe('1111');
  });

  test('non-product display lines are ignored', () => {
    const original = command();
    expect(
      attachHsnToReversalCommands([original], [closingLine({ displayType: 'tax' })], 'regular')[0],
    ).toBe(original);
  });

  test('without a GST registration type the commands are unchanged', () => {
    const commands = [command()];
    expect(attachHsnToReversalCommands(commands, [closingLine()], null)).toBe(commands);
  });
});

describe('account.move state (account_move.py:9-14)', () => {
  const move = (values: Partial<Parameters<typeof needsL10nInState>[0]> = {}) => ({
    countryCode: 'IN',
    l10nInStateId: null,
    journalType: 'sale',
    hasPosSession: true,
    hasReversedPosOrder: false,
    ...values,
  });

  test('an Indian sale move of a POS session without state needs it', () => {
    expect(needsL10nInState(move())).toBe(true);
    expect(needsL10nInState(move({ hasPosSession: false, hasReversedPosOrder: true }))).toBe(true);
  });

  test('otherwise it does not', () => {
    expect(needsL10nInState(move({ countryCode: 'VN' }))).toBe(false);
    expect(needsL10nInState(move({ l10nInStateId: 5 }))).toBe(false);
    expect(needsL10nInState(move({ journalType: 'purchase' }))).toBe(false);
    expect(needsL10nInState(move({ hasPosSession: false }))).toBe(false);
  });

  test('the assigned state is the company state', () => {
    expect(l10nInStateForMove(move(), 12)).toBe(12);
    expect(l10nInStateForMove(move({ l10nInStateId: 5 }), 12)).toBe(5);
    expect(l10nInStateForMove(move({ countryCode: 'VN' }), 12)).toBeNull();
  });
});
