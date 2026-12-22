import { describe, expect, test } from 'bun:test';

import { planBatchDecaAction, planPickingDecaAction, selectDecaDeliveries } from '../index';

// Odoo 20 sources: odoo-old/addons/l10n_es_stock_batch/models/stock_picking_batch.py
// (:24-25) delegates to odoo-old/addons/l10n_es_stock/models/stock_picking.py
// (:22-41), pinned 67611077d3ee. Neither addon ships Odoo tests, so every case
// derives from the source.

const delivery = (id: bigint, name: string, state = 'assigned') => ({
  id,
  name,
  pickingTypeCode: 'outgoing',
  state,
});

const receipt = (id: bigint, name: string, state = 'assigned') => ({
  id,
  name,
  pickingTypeCode: 'incoming',
  state,
});

describe('selectDecaDeliveries (filtered picking_type_code, l10n_es_stock :23)', () => {
  test('keeps only outgoing pickings in recordset order', () => {
    expect(
      selectDecaDeliveries([
        receipt(1n, 'WH/IN/1'),
        delivery(2n, 'WH/OUT/2'),
        delivery(3n, 'WH/OUT/3'),
      ]),
    ).toEqual([delivery(2n, 'WH/OUT/2'), delivery(3n, 'WH/OUT/3')]);
  });

  test('an unset picking type code is not a delivery', () => {
    expect(
      selectDecaDeliveries([{ id: 1n, name: 'P1', pickingTypeCode: null, state: 'assigned' }]),
    ).toEqual([]);
  });

  test('duplicate ids collapse like a recordset before filtering', () => {
    expect(
      selectDecaDeliveries([
        delivery(2n, 'WH/OUT/2'),
        receipt(2n, 'WH/IN/2'),
        delivery(1n, 'WH/OUT/1'),
      ]),
    ).toEqual([delivery(2n, 'WH/OUT/2'), delivery(1n, 'WH/OUT/1')]);
  });
});

describe('planPickingDecaAction (action_l10n_es_print_deca, :22-41)', () => {
  test('deliveries open the DeCA wizard with exactly their ids', () => {
    expect(
      planPickingDecaAction([
        delivery(4n, 'WH/OUT/4'),
        receipt(9n, 'WH/IN/9'),
        delivery(2n, 'WH/OUT/2', 'done'),
      ]),
    ).toEqual({
      kind: 'action',
      action: {
        type: 'ir.actions.act_window',
        name: 'Generate DeCA',
        res_model: 'l10n_es.deca.wizard',
        view_mode: 'form',
        target: 'new',
        context: { default_picking_ids: [4n, 2n] },
      },
    });
  });

  test('no delivery raises the delivery-only error', () => {
    const expected = {
      kind: 'error',
      code: 'no_delivery',
      message: 'The DeCA can only be printed for deliveries.',
      pickingNames: [],
    };
    expect(planPickingDecaAction([])).toEqual(expected);
    expect(planPickingDecaAction([receipt(1n, 'WH/IN/1')])).toEqual(expected);
  });

  test('draft or cancelled deliveries are refused, named in recordset order', () => {
    expect(
      planPickingDecaAction([
        delivery(1n, 'WH/OUT/1'),
        delivery(2n, 'WH/OUT/2', 'draft'),
        delivery(3n, 'WH/OUT/3', 'cancel'),
      ]),
    ).toEqual({
      kind: 'error',
      code: 'draft_or_cancelled',
      message: 'The DeCA cannot be printed for draft or cancelled deliveries: WH/OUT/2, WH/OUT/3',
      pickingNames: ['WH/OUT/2', 'WH/OUT/3'],
    });
  });

  test('a draft non-delivery neither blocks nor is named', () => {
    expect(
      planPickingDecaAction([receipt(1n, 'WH/IN/1', 'draft'), delivery(2n, 'WH/OUT/2')]),
    ).toEqual({
      kind: 'action',
      action: {
        type: 'ir.actions.act_window',
        name: 'Generate DeCA',
        res_model: 'l10n_es.deca.wizard',
        view_mode: 'form',
        target: 'new',
        context: { default_picking_ids: [2n] },
      },
    });
  });
});

describe('planBatchDecaAction (stock_picking_batch.py:24-25)', () => {
  test('the batch plan is the delegated picking plan of all the pickings', () => {
    const pickings = [
      delivery(3n, 'B/OUT/3'),
      receipt(8n, 'B/IN/8'),
      delivery(1n, 'B/OUT/1', 'draft'),
    ];
    expect(planBatchDecaAction(pickings)).toEqual(planPickingDecaAction(pickings));
  });

  test('an empty batch still gets the delivery-only error', () => {
    expect(planBatchDecaAction([])).toEqual({
      kind: 'error',
      code: 'no_delivery',
      message: 'The DeCA can only be printed for deliveries.',
      pickingNames: [],
    });
  });
});
