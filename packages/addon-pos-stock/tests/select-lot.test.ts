import { describe, expect, test } from 'bun:test';

import {
  applyLotSelection,
  buildSelectLotState,
  confirmLots,
  getLotSourceOptions,
  removeLotSelection,
  shouldConfirmOnKeyDown,
} from '../index';

// Odoo 20 source: odoo-old/addons/pos_stock/static/src/app/
// {components/popups/select_lot_popup.js, services/pos_store.js,
// screens/ticket_screen/ticket_screen.js, components/popups/date_picker_popup.js}
// (pinned 67611077d3ee), lines cited per describe.

describe('SelectLotPopup state (select_lot_popup.js:48-62)', () => {
  test('a single lot prefills the value; blank rows are dropped and text trimmed', () => {
    const array = [
      { id: 1, text: ' A ' },
      { id: 2, text: '  ' },
      { id: 3, text: 'B' },
    ];
    expect(buildSelectLotState(array, true)).toEqual({
      value: ' A ',
      values: [
        { text: 'A', id: 1 },
        { text: 'B', id: 3 },
      ],
    });
    expect(buildSelectLotState(array, false).value).toBe('');
  });
});

describe('getSources (select_lot_popup.js:67-111)', () => {
  const options = [
    { id: 1, name: 'LOT1', productQty: 2 },
    { id: 2, name: 'LOT2', productQty: 1 },
  ];

  test('matching options exclude the already selected names', () => {
    expect(
      getLotSourceOptions({
        options,
        values: [{ text: 'LOT1', id: 1 }],
        customInput: false,
        currentInput: 'LOT',
      }),
    ).toEqual([{ kind: 'existing', id: 2, label: 'LOT2', expirationDate: null }]);
  });

  test('with no match a typed custom input can be created when allowed', () => {
    expect(
      getLotSourceOptions({ options, values: [], customInput: true, currentInput: 'NEW' }),
    ).toEqual([
      { kind: 'create', id: 'NEW', label: 'Create Lot/Serial number...', currentInput: 'NEW' },
    ]);
  });

  test('otherwise the no-match entry is offered', () => {
    expect(
      getLotSourceOptions({ options, values: [], customInput: false, currentInput: 'NEW' }),
    ).toEqual([{ kind: 'none', label: 'No existing Lot/Serial number found...' }]);
  });
});

describe('onSelect (select_lot_popup.js:116-134)', () => {
  const state = { value: '', values: [{ text: 'A', id: 1 }] };

  test('a duplicate name is refused', () => {
    expect(
      applyLotSelection({
        state,
        lot: { create: true, id: 'A', currentInput: 'A' },
        isSingleItem: false,
      }),
    ).toEqual({
      state,
      notification: 'duplicate',
    });
  });

  test('a non-created lot is invalid', () => {
    expect(
      applyLotSelection({ state, lot: { create: false, id: 2, label: 'B' }, isSingleItem: false }),
    ).toEqual({
      state,
      notification: 'invalid',
    });
  });

  test('a typed value is appended and the input cleared', () => {
    expect(
      applyLotSelection({
        state,
        lot: { create: true, id: 'B', currentInput: 'B' },
        isSingleItem: false,
      }),
    ).toEqual({
      state: {
        value: '',
        values: [
          { text: 'A', id: 1 },
          { text: 'B', id: 'B' },
        ],
      },
      notification: null,
    });
  });

  test('a picked option keeps its label, id and expiration date', () => {
    expect(
      applyLotSelection({
        state: { value: '', values: [] },
        lot: { create: true, id: 2, label: 'B', expirationDate: '2026-01-01' },
        isSingleItem: false,
      }),
    ).toEqual({
      state: { value: '', values: [{ text: 'B', id: 2, expirationDate: '2026-01-01' }] },
      notification: null,
    });
  });

  test('a single-item popup replaces the value and keeps its text', () => {
    expect(
      applyLotSelection({
        state,
        lot: { create: true, id: 'B', currentInput: 'B' },
        isSingleItem: true,
      }),
    ).toEqual({
      state: { value: 'B', values: [{ text: 'B', id: 'B' }] },
      notification: null,
    });
  });

  test('removeItem drops one value by id', () => {
    expect(
      removeLotSelection(
        [
          { text: 'A', id: 1 },
          { text: 'B', id: 2 },
        ],
        1,
      ),
    ).toEqual([{ text: 'B', id: 2 }]);
  });
});

describe('confirm (select_lot_popup.js:138-168)', () => {
  const base = {
    options: [{ id: 1, name: 'LOT1', productQty: 2 }],
    array: [{ id: 1, text: 'LOT1' }],
    customInput: true,
    uniqueValues: false,
    isLotNameUsed: () => false,
    isSingleItem: false,
  };

  test('the typed value is selected first, then valid values are kept', () => {
    expect(
      confirmLots({ ...base, state: { value: 'NEW', values: [{ text: 'LOT1', id: 1 }] } }),
    ).toEqual({
      state: {
        value: '',
        values: [
          { text: 'LOT1', id: 1 },
          { text: 'NEW', id: 'NEW' },
        ],
      },
      notification: null,
      result: [
        { text: 'LOT1', _id: 0, expirationDate: undefined, id: 1 },
        { text: 'NEW', _id: 1, expirationDate: undefined },
      ],
    });
  });

  test('unique values deduplicate by trimmed text, last wins', () => {
    const confirmed = confirmLots({
      ...base,
      uniqueValues: true,
      state: {
        value: '',
        values: [
          { text: 'A', id: 1 },
          { text: 'A ', id: 2 },
        ],
      },
    });
    expect(confirmed.result).toEqual([{ text: 'A ', _id: 0, expirationDate: undefined }]);
  });

  test('unused and allowed values filter the result', () => {
    const confirmed = confirmLots({
      ...base,
      customInput: false,
      isLotNameUsed: (value) => value === 'LOT1',
      state: {
        value: '',
        values: [
          { text: 'LOT1', id: 1 },
          { text: 'OTHER', id: 2 },
        ],
      },
    });
    expect(confirmed.result).toEqual([]);
  });
});

describe('onKeyDown (select_lot_popup.js:173-178)', () => {
  test('Enter confirms only with a selected value', () => {
    expect(shouldConfirmOnKeyDown('Enter', 1)).toBe(true);
    expect(shouldConfirmOnKeyDown('Enter', 0)).toBe(false);
    expect(shouldConfirmOnKeyDown('Escape', 1)).toBe(false);
  });
});
