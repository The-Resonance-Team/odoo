import { describe, expect, test } from 'bun:test';

import { computeDecaPickingCounts, decaPickingSearchDomain, planOpenDecaPickings } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_es_stock/models/ir_attachment.py:11-28
// (_compute_l10n_es_deca_picking_count and action_l10n_es_open_deca_pickings).
// l10n_es_stock ships no Odoo tests.

describe('decaPickingSearchDomain (:13, :17)', () => {
  test('the domain filters on the Many2many attachment ids', () => {
    expect(decaPickingSearchDomain([4n, 5n])).toEqual([
      ['l10n_es_deca_attachment_ids', 'in', [4n, 5n]],
    ]);
  });

  test('no attachment matches nothing', () => {
    expect(decaPickingSearchDomain([])).toEqual([['l10n_es_deca_attachment_ids', 'in', []]]);
  });
});

describe('computeDecaPickingCounts (_compute_l10n_es_deca_picking_count, :11-13)', () => {
  const pickings = [
    { decaAttachmentIds: [1n, 2n] },
    { decaAttachmentIds: [] },
    { decaAttachmentIds: [2n] },
    { decaAttachmentIds: [3n] },
  ];

  test('each attachment counts the pickings linked to it', () => {
    expect(computeDecaPickingCounts([1n, 2n, 3n], pickings)).toEqual([
      { attachmentId: 1n, pickingCount: 1 },
      { attachmentId: 2n, pickingCount: 2 },
      { attachmentId: 3n, pickingCount: 1 },
    ]);
  });

  test('an unlinked attachment counts zero', () => {
    expect(computeDecaPickingCounts([9n], pickings)).toEqual([
      { attachmentId: 9n, pickingCount: 0 },
    ]);
  });

  test('the recordset order is kept', () => {
    expect(computeDecaPickingCounts([2n, 1n], pickings).map((count) => count.attachmentId)).toEqual(
      [2n, 1n],
    );
  });
});

describe('planOpenDecaPickings (action_l10n_es_open_deca_pickings, :15-28)', () => {
  test('the pickings window opens in a new target without create', () => {
    expect(
      planOpenDecaPickings({
        attachmentName: 'DeCA - WH/OUT/0001',
        pickingIds: [7n, 9n],
        treeViewId: 42n,
      }),
    ).toEqual({
      type: 'ir.actions.act_window',
      name: 'Deliveries of DeCA - WH/OUT/0001',
      res_model: 'stock.picking',
      view_mode: 'list',
      views: [[42n, 'list']],
      domain: [['id', 'in', [7n, 9n]]],
      target: 'new',
      context: { create: false },
    });
  });

  test('a False attachment name formats like Python %s', () => {
    const action = planOpenDecaPickings({ attachmentName: null, pickingIds: [], treeViewId: 1n });
    expect(action.name).toBe('Deliveries of False');
    expect(action.domain).toEqual([['id', 'in', []]]);
  });
});
