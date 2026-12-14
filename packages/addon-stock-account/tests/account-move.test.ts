import { describe, expect, test } from 'bun:test';

import {
  buildProductValueAction,
  extractExtraInvoicedLotValues,
  filterCopiedCogsLines,
  planCancelCogs,
  planDraftCogs,
  planPostCogs,
  selectLinesOnchangeCurrency,
  selectMovesToSetValue,
  type CogsMoveLine,
} from '../index';

// Odoo 20 source: odoo-old/addons/stock_account/models/account_move.py (pinned
// 67611077d3ee). Odoo cases: addons/stock_account/tests/test_account_move.py
// posts a customer invoice and counts its two COGS lines
// (test_standard_perpetual_01_mc_01), and
// test_stockvaluationlayer.py test_avco_and_credit_note reverses an invoice
// and asserts its COGS lines. The copy, the post/cancel workflow, the unlink
// and the `_set_value` calls are the ORM's.

const line = (overrides: Partial<CogsMoveLine> = {}): CogsMoveLine => ({
  cogsMoves: [],
  ...overrides,
});

describe('selectLinesOnchangeCurrency (_get_lines_onchange_currency, :15-17)', () => {
  test('keeps every line but a COGS line', () => {
    const lines = [
      { displayType: 'product' as const },
      { displayType: 'cogs' as const },
      { displayType: 'tax' as const },
    ];
    expect(selectLinesOnchangeCurrency(lines)).toEqual([
      { displayType: 'product' },
      { displayType: 'tax' },
    ]);
  });

  test('an all-COGS move keeps nothing', () => {
    expect(selectLinesOnchangeCurrency([{ displayType: 'cogs' as const }])).toEqual([]);
  });
});

describe('filterCopiedCogsLines (copy_data, :19-34)', () => {
  const cogsCommand = [0, 0, { display_type: 'cogs', cogs_origin_id: 5 }] as const;
  const syntheticCogs = [0, 0, { display_type: 'cogs' }] as const;
  const productCommand = [0, 0, { display_type: 'product' }] as const;
  const writeCommand = [1, 7, { display_type: 'cogs', cogs_origin_id: 5 }] as const;

  test('drops a create command of a COGS line with an origin', () => {
    expect(filterCopiedCogsLines([{ line_ids: [cogsCommand, productCommand] }], false)).toEqual([
      { line_ids: [productCommand] },
    ]);
  });

  test('keeps a synthetic COGS line without an origin', () => {
    expect(filterCopiedCogsLines([{ line_ids: [syntheticCogs] }], false)).toEqual([
      { line_ids: [syntheticCogs] },
    ]);
  });

  test('keeps a non-create command', () => {
    expect(filterCopiedCogsLines([{ line_ids: [writeCommand] }], false)).toEqual([
      { line_ids: [writeCommand] },
    ]);
  });

  test('move_reverse_cancel keeps every line', () => {
    expect(filterCopiedCogsLines([{ line_ids: [cogsCommand] }], true)).toEqual([
      { line_ids: [cogsCommand] },
    ]);
  });

  test('vals without line_ids are unchanged', () => {
    expect(filterCopiedCogsLines([{ ref: 'INV/1' }], false)).toEqual([{ ref: 'INV/1' }]);
  });
});

describe('selectMovesToSetValue (_post/button_draft/button_cancel filter)', () => {
  test('keeps incoming and dropshipped moves only', () => {
    const lines = [
      line({
        cogsMoves: [
          { moveId: 1n, isIn: true, isDropship: false },
          { moveId: 2n, isIn: false, isDropship: true },
          { moveId: 3n, isIn: false, isDropship: false },
        ],
      }),
    ];
    expect(selectMovesToSetValue(lines)).toEqual([1n, 2n]);
  });

  test('the many2many union counts a move once', () => {
    const move = { moveId: 1n, isIn: true, isDropship: false };
    expect(
      selectMovesToSetValue([line({ cogsMoves: [move] }), line({ cogsMoves: [move] })]),
    ).toEqual([1n]);
  });

  test('no lines select nothing', () => {
    expect(selectMovesToSetValue([])).toEqual([]);
  });
});

describe('planPostCogs (_post, :36-48)', () => {
  const lines = [line({ cogsMoves: [{ moveId: 9n, isIn: true, isDropship: false }] })];

  test('a normal post revalues its incoming COGS moves', () => {
    expect(planPostCogs({ moveReverseCancel: false, lines })).toEqual({ revalueMoveIds: [9n] });
  });

  test('a move posted to cancel another changes nothing', () => {
    expect(planPostCogs({ moveReverseCancel: true, lines })).toEqual({ revalueMoveIds: [] });
  });
});

describe('planDraftCogs (button_draft, :50-54)', () => {
  test('resets the same moves as the post', () => {
    expect(
      planDraftCogs([line({ cogsMoves: [{ moveId: 9n, isIn: false, isDropship: true }] })]),
    ).toEqual({ revalueMoveIds: [9n] });
  });
});

describe('planCancelCogs (button_cancel, :56-66)', () => {
  test('unlinks every COGS line and revalues the incoming/dropshipped moves', () => {
    expect(
      planCancelCogs([
        {
          lineId: 4n,
          displayType: 'cogs',
          cogsMoves: [{ moveId: 9n, isIn: true, isDropship: false }],
        },
        {
          lineId: 5n,
          displayType: 'product',
          cogsMoves: [{ moveId: 10n, isIn: false, isDropship: false }],
        },
      ]),
    ).toEqual({ cogsLineIdsToUnlink: [4n], revalueMoveIds: [9n] });
  });
});

describe('extractExtraInvoicedLotValues (_extract_extra_invoiced_lot_values, :81-88)', () => {
  test('fills each property definition with the lot value of its name', () => {
    expect(
      extractExtraInvoicedLotValues({
        lotPropertiesDefinition: [{ name: 'color' }, { name: 'size', type: 'char' }],
        lotProperties: { color: 'red' },
      }),
    ).toEqual({
      lotProperties: [
        { name: 'color', value: 'red' },
        { name: 'size', type: 'char', value: undefined },
      ],
    });
  });
});

describe('buildProductValueAction (action_show_product_value, :90-98)', () => {
  test('returns the product value form action', () => {
    expect(buildProductValueAction(12n)).toEqual({
      type: 'ir.actions.act_window',
      name: 'Product Value',
      res_model: 'product.value',
      res_id: 12n,
      view_mode: 'form',
    });
  });

  test('the label is a parameter', () => {
    expect(buildProductValueAction(12n, 'Valeur produit').name).toBe('Valeur produit');
  });
});
