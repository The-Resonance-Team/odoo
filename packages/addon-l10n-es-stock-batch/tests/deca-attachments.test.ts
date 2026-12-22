import { describe, expect, test } from 'bun:test';

import { computeBatchDecaAttachmentIds } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_es_stock_batch/models/stock_picking_batch.py
// (pinned 67611077d3ee), :19-22. The union semantics come from
// odoo/orm/fields_relational.py:727-731 and odoo/tools/misc.py:1181-1192.

describe('computeBatchDecaAttachmentIds (_compute_l10n_es_deca_attachment_ids, :19-22)', () => {
  test('a batch without pickings reads the empty recordset', () => {
    expect(computeBatchDecaAttachmentIds([])).toEqual([]);
  });

  test('one picking keeps its attachment read order', () => {
    // ir.attachment._order is 'id desc' (ir_attachment.py:99).
    expect(computeBatchDecaAttachmentIds([[7n, 4n, 2n]])).toEqual([7n, 4n, 2n]);
  });

  test('the recordset union keeps the first occurrence across pickings', () => {
    expect(
      computeBatchDecaAttachmentIds([
        [7n, 4n],
        [4n, 9n],
        [2n, 7n],
      ]),
    ).toEqual([7n, 4n, 9n, 2n]);
  });

  test('an empty picking contributes nothing', () => {
    expect(computeBatchDecaAttachmentIds([[], [3n], []])).toEqual([3n]);
  });

  test('duplicates inside one list are removed like the unique helper', () => {
    expect(computeBatchDecaAttachmentIds([[5n, 5n, 1n]])).toEqual([5n, 1n]);
  });

  test('the input lists are not mutated', () => {
    const pickingAttachmentIds = [[7n, 4n], [4n]];
    computeBatchDecaAttachmentIds(pickingAttachmentIds);
    expect(pickingAttachmentIds).toEqual([[7n, 4n], [4n]]);
  });
});
