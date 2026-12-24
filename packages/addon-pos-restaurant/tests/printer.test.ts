import { describe, expect, test } from 'bun:test';

import {
  courseTicketChange,
  preparePreparationReceipts,
  preparationExtraData,
  setRestaurantReceiptCommonData,
} from '../index';

// Odoo sources: utils/printer/generate_printer_data.js,
// receipt/pos_order_receipt.py and printCourseTicket in services/pos_store.js.

describe('preparationExtraData', () => {
  test('table number and floor name, false when missing', () => {
    expect(preparationExtraData(5, 'Main Floor')).toEqual({
      table_name: 5,
      floor_name: 'Main Floor',
    });
    expect(preparationExtraData(undefined, undefined)).toEqual({
      table_name: false,
      floor_name: false,
    });
    expect(preparationExtraData(0, '')).toEqual({ table_name: false, floor_name: false });
  });
});

describe('setRestaurantReceiptCommonData', () => {
  test('merges into extra_data without mutating the receipt', () => {
    const receipt = { id: 1, extra_data: { order_label: 'A' } };
    const result = setRestaurantReceiptCommonData(receipt, {
      isRestaurant: true,
      tableNumber: 5,
      floorName: 'Main Floor',
    });
    expect(result).toEqual({
      id: 1,
      extra_data: { order_label: 'A', table_name: 5, floor_name: 'Main Floor' },
    });
    expect(receipt.extra_data).toEqual({ order_label: 'A' });
  });

  test('a non restaurant receipt is returned untouched', () => {
    const receipt = { extra_data: {} };
    expect(
      setRestaurantReceiptCommonData(receipt, {
        isRestaurant: false,
        tableNumber: 5,
        floorName: 'Main',
      }),
    ).toBe(receipt);
  });
});

describe('preparePreparationReceipts', () => {
  test('a table receipt loses its order label', () => {
    const receipts = [{ extra_data: { order_label: 'A' } }, { extra_data: { order_label: 'B' } }];
    const result = preparePreparationReceipts(receipts, {
      isRestaurant: true,
      tableNumber: 5,
      floorName: 'Main',
    });
    expect(result[0].extra_data).toEqual({
      order_label: false,
      table_name: 5,
      floor_name: 'Main',
    });
    expect(result[1].extra_data.order_label).toBe(false);
    expect(receipts[0].extra_data.order_label).toBe('A');
  });

  test('a receipt without table keeps its label', () => {
    const [result] = preparePreparationReceipts([{ extra_data: { order_label: 'A' } }], {
      isRestaurant: true,
      tableNumber: null,
      floorName: null,
    });
    expect(result.extra_data).toEqual({
      order_label: 'A',
      table_name: false,
      floor_name: false,
    });
  });

  test('non restaurant receipts are returned as a copy', () => {
    const receipts = [{ extra_data: { order_label: 'A' } }];
    const result = preparePreparationReceipts(receipts, {
      isRestaurant: false,
      tableNumber: 5,
      floorName: 'Main',
    });
    expect(result).toEqual(receipts);
    expect(result).not.toBe(receipts);
  });
});

describe('courseTicketChange', () => {
  test('note update payload built when firing a course', () => {
    expect(courseTicketChange({ courseName: 'Course 2', showItems: true, lineCount: 3 })).toEqual({
      quantity: 0,
      categoryCount: [],
      addedQuantity: [],
      removedQuantity: [],
      noteUpdateCount: 3,
      noteUpdateTitle: 'Course 2 fired',
      printNoteUpdateData: true,
    });
    expect(
      courseTicketChange({ courseName: 'Course 1', showItems: false, lineCount: 0 })
        .printNoteUpdateData,
    ).toBe(false);
  });
});
