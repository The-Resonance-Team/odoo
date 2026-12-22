import { describe, expect, test } from 'bun:test';

import { planDecaPrint, type DecaPicking } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_es_stock/models/stock_picking.py:22-41
// (action_l10n_es_print_deca). l10n_es_stock ships no Odoo tests.

function picking(overrides: Partial<DecaPicking> & { id: bigint }): DecaPicking {
  return {
    name: `WH/OUT/${overrides.id}`,
    pickingTypeCode: 'outgoing',
    state: 'assigned',
    ...overrides,
  };
}

describe('planDecaPrint (action_l10n_es_print_deca, :22-41)', () => {
  test('no picking at all cannot print a DeCA', () => {
    expect(planDecaPrint([])).toEqual({
      kind: 'error',
      message: 'The DeCA can only be printed for deliveries.',
    });
  });

  test('only deliveries (outgoing) can print a DeCA', () => {
    expect(
      planDecaPrint([
        picking({ id: 1n, pickingTypeCode: 'incoming' }),
        picking({ id: 2n, pickingTypeCode: 'internal' }),
      ]),
    ).toEqual({ kind: 'error', message: 'The DeCA can only be printed for deliveries.' });
  });

  test('a draft or cancelled delivery is refused with the joined names', () => {
    const message =
      'The DeCA cannot be printed for draft or cancelled deliveries: WH/OUT/2, WH/OUT/3';
    expect(
      planDecaPrint([
        picking({ id: 1n }),
        picking({ id: 2n, state: 'draft' }),
        picking({ id: 3n, state: 'cancel' }),
      ]),
    ).toEqual({ kind: 'error', message });
  });

  test('a draft incoming picking is filtered out before the draft check', () => {
    const plan = planDecaPrint([
      picking({ id: 1n }),
      picking({ id: 2n, pickingTypeCode: 'incoming', state: 'draft' }),
    ]);
    expect(plan).toEqual({
      kind: 'action',
      action: {
        type: 'ir.actions.act_window',
        name: 'Generate DeCA',
        res_model: 'l10n_es.deca.wizard',
        view_mode: 'form',
        target: 'new',
        context: { default_picking_ids: [1n] },
      },
    });
  });

  test('the wizard context carries only the outgoing ids, in order', () => {
    const plan = planDecaPrint([
      picking({ id: 3n }),
      picking({ id: 1n, pickingTypeCode: 'incoming' }),
      picking({ id: 2n }),
    ]);
    expect(plan.kind).toBe('action');
    if (plan.kind !== 'action') throw new Error('expected the wizard action');
    expect(plan.action.context.default_picking_ids).toEqual([3n, 2n]);
  });

  test('a recordset has no duplicate ids', () => {
    const plan = planDecaPrint([picking({ id: 1n }), picking({ id: 1n })]);
    expect(plan.kind).toBe('action');
    if (plan.kind !== 'action') throw new Error('expected the wizard action');
    expect(plan.action.context.default_picking_ids).toEqual([1n]);
  });
});
